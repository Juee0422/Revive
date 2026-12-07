"""Stage 3: Aspect-ratio-preserving perspective correction."""

from typing import Sequence

import cv2
import numpy as np

from app.models.schemas import CornerPoint


def _compute_target_dimensions(pts: np.ndarray) -> tuple[int, int]:
    """Compute output width and height preserving the photograph's natural proportions."""
    tl, tr, br, bl = pts
    width_top = float(np.linalg.norm(tr - tl))
    width_bottom = float(np.linalg.norm(br - bl))
    height_left = float(np.linalg.norm(bl - tl))
    height_right = float(np.linalg.norm(br - tr))

    # Use geometric mean of opposing edges to avoid stretching skewed edges
    avg_w = max(width_top, width_bottom) * 0.55 + ((width_top + width_bottom) * 0.5) * 0.45
    avg_h = max(height_left, height_right) * 0.55 + ((height_left + height_right) * 0.5) * 0.45

    target_w = max(64, int(round(avg_w)))
    target_h = max(64, int(round(avg_h)))
    return target_w, target_h


def warp_perspective_from_corners(
    bgr: np.ndarray, corners: Sequence[CornerPoint]
) -> np.ndarray:
    """Transform the detected quadrilateral into a clean, undistorted rectangle."""
    h, w = bgr.shape[:2]
    src = np.array(
        [[pt.x * w, pt.y * h] for pt in corners],
        dtype=np.float32,
    )

    # Check if corners are essentially the full unrotated image
    full_rect = np.array([[0, 0], [w, 0], [w, h], [0, h]], dtype=np.float32)
    if np.max(np.abs(src - full_rect)) < 2.5:
        return bgr.copy()

    target_w, target_h = _compute_target_dimensions(src)
    dst = np.array(
        [
            [0.0, 0.0],
            [float(target_w - 1), 0.0],
            [float(target_w - 1), float(target_h - 1)],
            [0.0, float(target_h - 1)],
        ],
        dtype=np.float32,
    )

    matrix = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(
        bgr,
        matrix,
        (target_w, target_h),
        flags=cv2.INTER_LANCZOS4,
        borderMode=cv2.BORDER_REPLICATE,
    )
    return warped
