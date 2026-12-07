"""Stage 2/7: Pre-processing technical & preservation-aware image analysis."""

import math
from typing import Tuple

import cv2
import numpy as np

from app.models.schemas import (
    PhotoAnalysisReport,
    ProcessingSettings,
    ScanFrameAnalysis,
)
from app.services.face_preservation import detect_faces_for_protection
from app.services.glare_reduction import analyze_glare
from app.services.perspective import warp_perspective_from_corners
from app.services.photo_detection import detect_photo_boundaries


def _gcd_aspect_ratio(w: int, h: int) -> str:
    g = math.gcd(w, h)
    rw, rh = w // g, h // g
    # Simplify awkward ratios like 1920x1281 into close friendly ratio
    if rw > 25 or rh > 25:
        ratio = w / max(1, h)
        common = [
            (1.0, "1:1"),
            (4 / 3, "4:3"),
            (3 / 4, "3:4"),
            (3 / 2, "3:2"),
            (2 / 3, "2:3"),
            (16 / 9, "16:9"),
            (5 / 4, "5:4"),
            (4 / 5, "4:5"),
            (7 / 5, "7:5"),
            (5 / 7, "5:7"),
        ]
        best = min(common, key=lambda c: abs(c[0] - ratio))
        if abs(best[0] - ratio) < 0.06:
            return best[1]
        return f"{ratio:.2f}:1"
    return f"{rw}:{rh}"


def _classify_blur(gray: np.ndarray) -> Tuple[float, str]:
    """Measure Laplacian variance and directional gradient isotropy to classify blur."""
    # Resize to standard analysis height if huge so variance is comparable across resolutions
    h, w = gray.shape[:2]
    scale = min(1.0, 1000.0 / max(h, w))
    work = cv2.resize(gray, (max(64, int(w * scale)), max(64, int(h * scale))), interpolation=cv2.INTER_AREA)

    lap = cv2.Laplacian(work, cv2.CV_64F)
    lap_var = float(lap.var())

    gx = cv2.Sobel(work, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(work, cv2.CV_64F, 0, 1, ksize=3)
    ex = float(np.mean(np.abs(gx)))
    ey = float(np.mean(np.abs(gy)))
    dir_ratio = max(ex, ey) / max(1e-5, min(ex, ey))

    if lap_var >= 135.0:
        return round(lap_var, 1), "sharp"
    if lap_var >= 65.0:
        return round(lap_var, 1), "natural_soft"
    if dir_ratio > 1.48:
        return round(lap_var, 1), "motion_blur"
    return round(lap_var, 1), "defocus_blur"


def _estimate_noise_and_grain(gray: np.ndarray) -> Tuple[str, bool]:
    """Estimate sensor/capture noise vs structured photographic film grain using MAD residual."""
    h, w = gray.shape[:2]
    scale = min(1.0, 800.0 / max(h, w))
    work = cv2.resize(gray, (max(64, int(w * scale)), max(64, int(h * scale))), interpolation=cv2.INTER_AREA).astype(np.float32)

    # Smooth with bilateral filter to isolate high-frequency texture/noise
    smooth = cv2.bilateralFilter(work, 5, 25, 25)
    residual = work - smooth
    # Only measure in low-gradient patches so edges aren't counted as noise
    grad_x = np.abs(cv2.Sobel(work, cv2.CV_32F, 1, 0, ksize=3))
    grad_y = np.abs(cv2.Sobel(work, cv2.CV_32F, 0, 1, ksize=3))
    flat_mask = (grad_x + grad_y) < np.percentile(grad_x + grad_y, 55)
    flat_res = residual[flat_mask] if np.any(flat_mask) else residual.ravel()
    sigma = float(np.median(np.abs(flat_res - np.median(flat_res))) * 1.4826)

    # Film grain tends to be uniform across midtones and slightly coarser
    if sigma < 2.4:
        return "low", False
    if sigma < 5.5:
        return "moderate", True
    return "high", sigma < 8.5


def analyze_photograph(bgr: np.ndarray) -> Tuple[PhotoAnalysisReport, ProcessingSettings]:
    """Run full pre-processing analysis on an uploaded or captured image."""
    h, w = bgr.shape[:2]
    mp = round((w * h) / 1_000_000.0, 2)
    aspect_str = _gcd_aspect_ratio(w, h)
    is_low_res = max(w, h) < 960

    # Detect boundaries first, then analyze the photograph interior!
    boundary = detect_photo_boundaries(bgr)
    interior = (
        warp_perspective_from_corners(bgr, boundary.corners)
        if boundary.detected
        else bgr
    )

    gray = cv2.cvtColor(interior, cv2.COLOR_BGR2GRAY)
    lab = cv2.cvtColor(interior, cv2.COLOR_BGR2LAB).astype(np.float32)
    l_ch, a_ch, b_ch = cv2.split(lab)

    # Check if original photograph is monochrome / B&W
    chroma_mag = np.sqrt((a_ch - 128.0) ** 2 + (b_ch - 128.0) ** 2)
    is_monochrome = float(np.percentile(chroma_mag, 90)) < 6.5

    sharpness_score, blur_type = _classify_blur(gray)
    noise_level, estimated_film_grain = _estimate_noise_and_grain(gray)

    mean_brightness = float(np.mean(gray))
    highlight_clip = float(np.mean(gray >= 250) * 100.0)
    shadow_clip = float(np.mean(gray <= 5) * 100.0)

    # Check uneven illumination across quadrants of interior
    ih, iw = gray.shape[:2]
    q_means = [
        float(np.mean(gray[: ih // 2, : iw // 2])),
        float(np.mean(gray[: ih // 2, iw // 2 :])),
        float(np.mean(gray[ih // 2 :, : iw // 2])),
        float(np.mean(gray[ih // 2 :, iw // 2 :])),
    ]
    illum_spread = max(q_means) - min(q_means)

    if mean_brightness < 68.0:
        exposure_status = "underexposed"
    elif mean_brightness > 205.0:
        exposure_status = "overexposed"
    elif illum_spread > 44.0:
        exposure_status = "uneven_illumination"
    else:
        exposure_status = "balanced"

    warmth = float(np.mean(b_ch) - 128.0)

    face_out = detect_faces_for_protection(interior)
    glare_info = analyze_glare(interior, face_out.protection_mask)

    # Build adaptive recommendations (never over-process!)
    rec_actions: list[str] = []
    if boundary.detected:
        rec_actions.append("Isolate photograph & crop surroundings")
    if boundary.tilt_degrees >= 2.0:
        rec_actions.append("Perspective correction")
    if glare_info.severity in ("low", "moderate", "severe"):
        rec_actions.append("Conservative glare attenuation")
    if exposure_status == "uneven_illumination":
        rec_actions.append("Gentle illumination leveling")
    if noise_level == "high":
        rec_actions.append("Mild edge-aware denoising")
    elif noise_level == "moderate" and not estimated_film_grain:
        rec_actions.append("Light capture-noise smoothing")
    if blur_type in ("defocus_blur", "motion_blur"):
        rec_actions.append("Conservative micro-contrast clarity")

    if not rec_actions:
        rec_actions.append("Faithful preservation pass (no heavy corrections needed)")

    # Recommend mode conservatively
    if (
        glare_info.severity in ("moderate", "severe")
        or blur_type in ("defocus_blur", "motion_blur")
        or noise_level == "high"
        or exposure_status == "uneven_illumination"
    ):
        rec_mode = "gentle"
    else:
        rec_mode = "faithful"

    guidance_messages = list(boundary.messages)
    if is_low_res:
        guidance_messages.append(
            f"Your uploaded image has modest resolution ({w} x {h}). Some fine details may remain unavailable; optional upscaling will not invent genuine details."
        )
    if glare_info.severity in ("moderate", "severe"):
        guidance_messages.append(
            f"{glare_info.severity.capitalize()} glossy glare detected ({glare_info.glare_area_pct:.1f}% of print). We'll attenuate recoverable reflections without fabricating obscured details."
        )
    if is_monochrome:
        guidance_messages.append(
            "Black-and-white / monochrome photograph detected. Automatic colorization is disabled to preserve original character."
        )

    # Derive adaptive default settings
    default_settings = ProcessingSettings(
        mode=rec_mode,
        corners=boundary.corners,
        apply_perspective_correction=boundary.detected or boundary.tilt_degrees >= 1.5,
        glare_reduction=45 if glare_info.severity != "none" else 0,
        clarity=22 if blur_type in ("defocus_blur", "motion_blur") else 10,
        denoising=28 if noise_level == "high" else (12 if noise_level == "moderate" and not estimated_film_grain else 0),
        sharpening=20 if blur_type in ("defocus_blur", "motion_blur") else 0,
        illumination_correction=30 if exposure_status == "uneven_illumination" else 0,
        color_preservation=True,
        upscale_2x=False,
    )

    report = PhotoAnalysisReport(
        width=w,
        height=h,
        megapixels=mp,
        aspect_ratio=aspect_str,
        is_low_resolution=is_low_res,
        is_monochrome=is_monochrome,
        sharpness_score=sharpness_score,
        blur_type=blur_type,  # type: ignore[arg-type]
        noise_level=noise_level,  # type: ignore[arg-type]
        estimated_film_grain=estimated_film_grain,
        exposure_status=exposure_status,  # type: ignore[arg-type]
        mean_brightness=round(mean_brightness, 1),
        highlight_clipping_pct=round(highlight_clip, 2),
        shadow_clipping_pct=round(shadow_clip, 2),
        color_cast_warmth=round(warmth, 1),
        glare_severity=glare_info.severity,
        glare_area_pct=glare_info.glare_area_pct,
        unrecoverable_glare_pct=glare_info.unrecoverable_pct,
        boundary_detection=boundary,
        faces_detected=len(face_out.regions),
        face_regions=face_out.regions,
        face_detail_warning=face_out.detail_warning,
        recommended_mode=rec_mode,  # type: ignore[arg-type]
        recommended_actions=rec_actions,
        guidance_messages=guidance_messages,
    )
    return report, default_settings


def analyze_live_scan_frame(bgr: np.ndarray) -> ScanFrameAnalysis:
    """Fast live-camera frame assessment for alignment, glare, darkness, and blur guidance."""
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    brightness = float(np.mean(gray))
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    is_blurry = lap_var < 45.0

    boundary = detect_photo_boundaries(bgr)
    glare_info = analyze_glare(bgr)
    glare_detected = glare_info.severity in ("moderate", "severe")

    if brightness < 52.0:
        status = "adjusting"
        guidance = "Lighting is too dark. Move to softer, brighter diffused light."
    elif glare_detected:
        status = "adjusting"
        guidance = "Glare detected. Try tilting the lighting angle slightly."
    elif not boundary.detected:
        status = "detecting"
        guidance = "Place the printed photograph fully inside the frame on a plain surface."
    elif boundary.edges_clipped:
        status = "adjusting"
        guidance = "Part of the photograph is outside the frame. Step back slightly."
    elif boundary.photo_area_ratio < 0.30:
        status = "almost_ready"
        guidance = "Move closer to the photograph so it fills most of the guide."
    elif boundary.tilt_degrees > 11.0:
        status = "almost_ready"
        guidance = "Keep the camera parallel to the photograph."
    elif is_blurry:
        status = "almost_ready"
        guidance = "Hold steady to bring the photograph into crisp focus."
    else:
        status = "ready_to_capture"
        guidance = "Good alignment. Hold steady — ready to capture."

    return ScanFrameAnalysis(
        status=status,  # type: ignore[arg-type]
        guidance=guidance,
        boundary_detected=boundary.detected,
        corners=boundary.corners,
        photo_area_ratio=boundary.photo_area_ratio,
        tilt_degrees=boundary.tilt_degrees,
        brightness=round(brightness, 1),
        glare_detected=glare_detected,
        is_blurry=is_blurry,
        edges_clipped=boundary.edges_clipped,
    )
