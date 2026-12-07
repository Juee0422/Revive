"""Stage 2: Printed photograph boundary and quadrilateral detection using OpenCV."""

import math
from typing import Tuple

import cv2
import numpy as np

from app.models.schemas import BoundaryDetectionResult, CornerPoint


def order_quad_points(pts: np.ndarray) -> np.ndarray:
    """Order 4 points consistently as [top-left, top-right, bottom-right, bottom-left]."""
    pts = np.asarray(pts, dtype=np.float32).reshape(4, 2)
    # Sort by sum (x+y) -> TL smallest, BR largest; diff (y-x) -> TR smallest, BL largest
    # More robust for rotated quads: sort by angle around centroid
    center = pts.mean(axis=0)
    angles = np.arctan2(pts[:, 1] - center[1], pts[:, 0] - center[0])
    # Angle order: top-left (~ -3pi/4), top-right (~ -pi/4), bottom-right (~ pi/4), bottom-left (~ 3pi/4)
    # Using sum/diff first when nearly axis-aligned, and verifying convexity
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    diff = np.diff(pts, axis=1).ravel()
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]

    # Check if two points collided (can happen at ~45 deg tilt); fallback to centroid angle
    unique_count = len({tuple(np.round(p, 1)) for p in rect})
    if unique_count < 4:
        order = np.argsort(angles)
        sorted_pts = pts[order]
        # Rotate list so index with smallest x+y is first
        tl_idx = int(np.argmin(sorted_pts.sum(axis=1)))
        rect = np.roll(sorted_pts, -tl_idx, axis=0)
    return rect


def _quad_area(quad: np.ndarray) -> float:
    return float(cv2.contourArea(quad.reshape(-1, 1, 2).astype(np.float32)))


def _is_valid_convex_quad(quad: np.ndarray, img_w: int, img_h: int) -> bool:
    if quad.shape != (4, 2):
        return False
    if not cv2.isContourConvex(quad.reshape(-1, 1, 2).astype(np.float32)):
        return False
    area = _quad_area(quad)
    img_area = float(img_w * img_h)
    if area < 0.08 * img_area or area > 0.96 * img_area:
        return False
    # Check interior angles are reasonable (between 40 and 145 degrees)
    for i in range(4):
        p0 = quad[i]
        p1 = quad[(i + 1) % 4]
        p2 = quad[(i + 2) % 4]
        v1 = p0 - p1
        v2 = p2 - p1
        n1 = np.linalg.norm(v1)
        n2 = np.linalg.norm(v2)
        if n1 < 10 or n2 < 10:
            return False
        cos_a = float(np.clip(np.dot(v1, v2) / (n1 * n2), -1.0, 1.0))
        deg = math.degrees(math.acos(cos_a))
        if deg < 40.0 or deg > 145.0:
            return False
    return True


def _score_candidate(
    quad: np.ndarray, gray: np.ndarray, edges: np.ndarray, img_w: int, img_h: int
) -> float:
    """Score candidate quad by boundary edge support, interior contrast vs surround, and area."""
    area_ratio = _quad_area(quad) / float(img_w * img_h)
    # Sample edge pixels along the 4 edges of the quad
    edge_hits = 0
    total_samples = 0
    for i in range(4):
        p1 = quad[i]
        p2 = quad[(i + 1) % 4]
        steps = 40
        for t in np.linspace(0.05, 0.95, steps):
            x = int(round(p1[0] * (1 - t) + p2[0] * t))
            y = int(round(p1[1] * (1 - t) + p2[1] * t))
            x0, x1 = max(0, x - 3), min(img_w, x + 4)
            y0, y1 = max(0, y - 3), min(img_h, y + 4)
            if x1 > x0 and y1 > y0:
                total_samples += 1
                if np.any(edges[y0:y1, x0:x1] > 0):
                    edge_hits += 1
    edge_support = edge_hits / max(1, total_samples)

    # Slight preference for moderate-to-large area when edge support is strong
    area_score = min(1.0, area_ratio / 0.65)
    # Penalize quads whose corners hug the outer 1% frame unless strong edge support
    margin_pts = 0
    for p in quad:
        if p[0] <= 2 or p[0] >= img_w - 3 or p[1] <= 2 or p[1] >= img_h - 3:
            margin_pts += 1
    border_penalty = 0.12 * margin_pts
    return 0.68 * edge_support + 0.32 * area_score - border_penalty


def _estimate_tilt_degrees(quad: np.ndarray) -> float:
    """Estimate perspective / rotation tilt angle in degrees from top & left edges."""
    top_dx = quad[1][0] - quad[0][0]
    top_dy = quad[1][1] - quad[0][1]
    bottom_dx = quad[2][0] - quad[3][0]
    bottom_dy = quad[2][1] - quad[3][1]
    top_angle = math.degrees(math.atan2(top_dy, top_dx))
    bottom_angle = math.degrees(math.atan2(bottom_dy, bottom_dx))
    # Combine rotation skew and perspective convergence
    rot_skew = abs((top_angle + bottom_angle) / 2.0)
    convergence = abs(top_angle - bottom_angle)
    left_dx = quad[3][0] - quad[0][0]
    left_dy = quad[3][1] - quad[0][1]
    right_dx = quad[2][0] - quad[1][0]
    right_dy = quad[2][1] - quad[1][1]
    left_angle = math.degrees(math.atan2(left_dx, left_dy))
    right_angle = math.degrees(math.atan2(right_dx, right_dy))
    vert_conv = abs(left_angle - right_angle)
    return round(max(rot_skew, convergence * 0.7, vert_conv * 0.7), 1)


def detect_photo_boundaries(bgr: np.ndarray) -> BoundaryDetectionResult:
    """Detect the printed photograph quadrilateral inside an image frame."""
    orig_h, orig_w = bgr.shape[:2]
    max_dim = 640.0
    scale = min(1.0, max_dim / max(orig_w, orig_h))
    work_w = max(64, int(round(orig_w * scale)))
    work_h = max(64, int(round(orig_h * scale)))
    small = cv2.resize(bgr, (work_w, work_h), interpolation=cv2.INTER_AREA)

    gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    # Bilateral smoothing suppresses wood/fabric grain while keeping crisp print edges sharp
    smooth_bgr = cv2.bilateralFilter(small, 9, 45, 45)
    smooth_gray = cv2.cvtColor(smooth_bgr, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(smooth_gray, (5, 5), 0)

    # Build multiple complementary edge/threshold maps to handle light/dark tables and white borders
    edge_maps: list[np.ndarray] = []

    # 1. Auto-Canny on bilateral-smoothed grayscale
    med = float(np.median(blurred))
    low = int(max(15, 0.50 * med))
    high = int(min(240, 1.35 * med))
    canny_gray = cv2.Canny(blurred, low, high)
    canny_gray = cv2.dilate(canny_gray, np.ones((3, 3), np.uint8), iterations=1)
    edge_maps.append(canny_gray)

    # 2. Multi-channel Lab gradient (catches colored paper/table transitions of similar luminance)
    lab = cv2.cvtColor(smooth_bgr, cv2.COLOR_BGR2Lab)
    l_ch, a_ch, b_ch = cv2.split(lab)
    grad_l = cv2.Canny(l_ch, 25, 80)
    grad_a = cv2.Canny(a_ch, 18, 55)
    grad_b = cv2.Canny(b_ch, 18, 55)
    color_edges = cv2.bitwise_or(grad_l, cv2.bitwise_or(grad_a, grad_b))
    color_edges = cv2.morphologyEx(color_edges, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    edge_maps.append(color_edges)

    # 3. Otsu + high-brightness paper mask (isolates white-bordered prints cleanly on darker desks)
    _, otsu = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    otsu_clean = cv2.morphologyEx(otsu, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    edge_maps.append(otsu_clean)

    # 4. Adaptive threshold for crisp print borders on patterned surfaces
    adapt = cv2.adaptiveThreshold(
        blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 15, 4
    )
    adapt = cv2.morphologyEx(adapt, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    edge_maps.append(adapt)

    candidates: list[Tuple[np.ndarray, float]] = []

    for emap in edge_maps:
        contours, _ = cv2.findContours(emap, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        contours = sorted(contours, key=cv2.contourArea, reverse=True)[:15]
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < 0.08 * work_w * work_h:
                continue
            hull = cv2.convexHull(cnt)
            peri = cv2.arcLength(hull, True)
            for eps in (0.015, 0.025, 0.04, 0.06):
                approx = cv2.approxPolyDP(hull, eps * peri, True)
                if len(approx) == 4:
                    quad = order_quad_points(approx.reshape(4, 2))
                    if _is_valid_convex_quad(quad, work_w, work_h):
                        sc = _score_candidate(quad, gray, color_edges, work_w, work_h)
                        candidates.append((quad, sc))
                    break
            else:
                # Fallback to minAreaRect on large distinct hull
                rect = cv2.minAreaRect(hull)
                box = cv2.boxPoints(rect)
                quad = order_quad_points(box)
                if _is_valid_convex_quad(quad, work_w, work_h):
                    sc = _score_candidate(quad, gray, color_edges, work_w, work_h) * 0.88
                    candidates.append((quad, sc))

    best_quad: np.ndarray | None = None
    best_score = 0.0
    if candidates:
        candidates.sort(key=lambda item: item[1], reverse=True)
        best_quad, best_score = candidates[0]

    # Check if detected quad is strong enough to represent an actual isolated print
    detected = best_quad is not None and best_score >= 0.42

    if detected and best_quad is not None:
        norm_pts = [
            CornerPoint(
                x=float(np.clip(p[0] / work_w, 0.0, 1.0)),
                y=float(np.clip(p[1] / work_h, 0.0, 1.0)),
            )
            for p in best_quad
        ]
        area_ratio = float(np.clip(_quad_area(best_quad) / float(work_w * work_h), 0.0, 1.0))
        tilt_deg = _estimate_tilt_degrees(best_quad)
        confidence = float(np.clip(best_score, 0.0, 0.99))
    else:
        # Fallback: gentle 3% inset or full-frame if it appears already cropped
        margin = 0.02
        norm_pts = [
            CornerPoint(x=margin, y=margin),
            CornerPoint(x=1.0 - margin, y=margin),
            CornerPoint(x=1.0 - margin, y=1.0 - margin),
            CornerPoint(x=margin, y=1.0 - margin),
        ]
        area_ratio = (1.0 - 2 * margin) ** 2
        tilt_deg = 0.0
        confidence = 0.35

    # Check if any corner touches the outer 1.5% edge of the frame (potential clipping)
    edges_clipped = any(
        pt.x <= 0.012 or pt.x >= 0.988 or pt.y <= 0.012 or pt.y >= 0.988
        for pt in norm_pts
    ) and detected

    messages: list[str] = []
    pct = int(round(area_ratio * 100))
    if not detected:
        messages.append(
            "No distinct surrounding table or album edge was detected — treating the frame as the full photograph. Adjust the corner markers manually if borders remain."
        )
    else:
        if pct < 45:
            messages.append(
                f"The photograph occupies only {pct}% of your image. Cropping closer or capturing nearer to the print improves final clarity."
            )
        if tilt_deg >= 3.0:
            messages.append(
                f"Your photograph is tilted (~{tilt_deg:.0f}°). We'll correct its perspective while preserving the original aspect ratio."
            )
        if edges_clipped:
            messages.append(
                "One or more edges touch the camera frame border. Verify the corner handles so no part of the photograph is cut off."
            )

    return BoundaryDetectionResult(
        detected=detected,
        confidence=round(confidence, 2),
        corners=norm_pts,
        photo_area_ratio=round(area_ratio, 3),
        tilt_degrees=tilt_deg,
        edges_clipped=edges_clipped,
        messages=messages,
    )
