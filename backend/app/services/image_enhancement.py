"""Stage 4 & 5: Modular, preservation-first adaptive image enhancement pipeline."""

from dataclasses import dataclass
from typing import List, Optional

import cv2
import numpy as np

from app.models.schemas import (
    ProcessingHistoryEntry,
    ProcessingSettings,
)
from app.services.face_preservation import detect_faces_for_protection
from app.services.glare_reduction import (
    GlareOutcome,
    analyze_glare,
    reduce_glare_conservatively,
)
from app.services.perspective import warp_perspective_from_corners
from app.services.photo_detection import detect_photo_boundaries


@dataclass
class EnhancementOutput:
    baseline_bgr: np.ndarray  # Perspective-corrected, unenhanced reference
    processed_bgr: np.ndarray  # Final enhanced output
    face_mask: np.ndarray
    face_boxes: list
    face_warning: Optional[str]
    glare_outcome: GlareOutcome
    history: List[ProcessingHistoryEntry]
    upscaled: bool


def _apply_illumination_leveling(bgr: np.ndarray, strength: int) -> np.ndarray:
    """Conservatively balance uneven room-light falloff without erasing scene shadows."""
    if strength <= 0:
        return bgr
    h, w = bgr.shape[:2]
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l_ch, a_ch, b_ch = cv2.split(lab)

    # Very large kernel captures only room/lamp gradient, never local photographic shadows
    k = max(51, (min(h, w) // 3) | 1)
    illum = cv2.GaussianBlur(l_ch, (k, k), 0)
    target_mean = float(np.mean(l_ch))
    correction = target_mean - illum
    # Cap shift so natural dark/bright regions stay authentic
    correction = np.clip(correction, -24.0, 24.0)
    alpha = (strength / 100.0) * 0.55
    l_balanced = np.clip(l_ch + alpha * correction, 0.0, 255.0)

    merged = cv2.merge([l_balanced, a_ch, b_ch]).astype(np.uint8)
    return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)


def _apply_edge_aware_denoising(
    bgr: np.ndarray, strength: int, face_mask: np.ndarray
) -> np.ndarray:
    """Apply conservative edge-aware denoising while protecting facial detail and texture."""
    if strength <= 0:
        return bgr
    norm = float(np.clip(strength / 100.0, 0.0, 1.0))
    # Keep NLM h parameters very conservative (max ~6.5) to retain film grain & texture
    h_lum = 1.5 + norm * 4.5
    h_col = 2.0 + norm * 5.0
    denoised = cv2.fastNlMeansDenoisingColored(
        bgr, None, h=h_lum, hColor=h_col, templateWindowSize=7, searchWindowSize=15
    )

    # Reduce denoising strength inside face/feature zones to 35% so eyes/skin texture stay intact
    blend_weight = np.full(bgr.shape[:2], 0.35 + 0.55 * norm, dtype=np.float32)
    blend_weight = blend_weight * (1.0 - 0.65 * face_mask)
    w3 = blend_weight[:, :, None]

    out = bgr.astype(np.float32) * (1.0 - w3) + denoised.astype(np.float32) * w3
    return np.clip(out, 0, 255).astype(np.uint8)


def _apply_conservative_clarity_and_sharpening(
    bgr: np.ndarray,
    clarity: int,
    sharpening: int,
    face_mask: np.ndarray,
) -> np.ndarray:
    """Apply halo-free local micro-contrast and edge-gated sharpening on luminance only."""
    if clarity <= 0 and sharpening <= 0:
        return bgr

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l_ch, a_ch, b_ch = cv2.split(lab)
    l_out = l_ch.copy()

    # 1. Conservative Clarity (gentle CLAHE blended lightly on luminance only)
    if clarity > 0:
        c_norm = float(np.clip(clarity / 100.0, 0.0, 1.0))
        clahe = cv2.createCLAHE(clipLimit=1.2 + c_norm * 0.8, tileGridSize=(8, 8))
        l_clahe = clahe.apply(np.clip(l_out, 0, 255).astype(np.uint8)).astype(np.float32)
        clarity_weight = (0.28 * c_norm) * (1.0 - 0.45 * face_mask)
        l_out = l_out * (1.0 - clarity_weight) + l_clahe * clarity_weight

    # 2. Controlled Halo-Safe Sharpening (edge-gated unsharp mask, suppressed on smooth areas & skin)
    if sharpening > 0:
        s_norm = float(np.clip(sharpening / 100.0, 0.0, 1.0))
        blurred = cv2.GaussianBlur(l_out, (0, 0), sigmaX=1.15)
        detail = l_out - blurred

        # Suppress flat-region noise amplification and high-contrast halo spikes
        mag = np.abs(detail)
        edge_gate = np.clip((mag - 1.8) / 8.0, 0.0, 1.0)
        halo_clamp = np.clip(detail, -16.0, 16.0)
        sharp_gain = (0.65 * s_norm) * (1.0 - 0.60 * face_mask) * edge_gate
        l_out = np.clip(l_out + sharp_gain * halo_clamp, 0.0, 255.0)

    merged = cv2.merge([l_out, a_ch, b_ch]).astype(np.uint8)
    return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)


def _preserve_original_color_profile(
    processed_bgr: np.ndarray, reference_bgr: np.ndarray
) -> np.ndarray:
    """Lock original CIELAB chromaticity (a*, b*) distribution to prevent color drift."""
    ref_lab = cv2.cvtColor(reference_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    proc_lab = cv2.cvtColor(processed_bgr, cv2.COLOR_BGR2LAB).astype(np.float32)

    pl, pa, pb = cv2.split(proc_lab)
    _, ra, rb = cv2.split(ref_lab)

    # Check if reference is monochrome -> enforce exact neutral chroma if so
    chroma = np.sqrt((ra - 128.0) ** 2 + (rb - 128.0) ** 2)
    if float(np.percentile(chroma, 90)) < 6.5:
        # Keep original subtle sepia/neutral cast strictly untouched from reference
        merged = cv2.merge([pl, ra, rb]).astype(np.uint8)
        return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

    # Blend processed chroma strongly toward original reference chroma mean & spread
    for ch_p, ch_r in ((pa, ra), (pb, rb)):
        mean_r, std_r = float(np.mean(ch_r)), max(1e-3, float(np.std(ch_r)))
        mean_p, std_p = float(np.mean(ch_p)), max(1e-3, float(np.std(ch_p)))
        matched = (ch_p - mean_p) * (std_r / std_p) + mean_r
        ch_p[:] = np.clip(0.85 * matched + 0.15 * ch_r, 0.0, 255.0)

    merged = cv2.merge([pl, pa, pb]).astype(np.uint8)
    return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)


def run_preservation_pipeline(
    original_bgr: np.ndarray,
    settings: ProcessingSettings,
) -> EnhancementOutput:
    """Execute the deterministic, preservation-first restoration pipeline on a derived copy."""
    history: List[ProcessingHistoryEntry] = [
        ProcessingHistoryEntry(
            step="import",
            label="Original image imported",
            applied=True,
            detail=f"Immutable source retained ({original_bgr.shape[1]} x {original_bgr.shape[0]}).",
        )
    ]

    # Step 1: Boundary detection & perspective isolation
    corners = settings.corners
    if corners is None:
        detected = detect_photo_boundaries(original_bgr)
        corners = detected.corners
        boundary_applied = detected.detected
    else:
        boundary_applied = True

    if settings.apply_perspective_correction and corners is not None:
        baseline_bgr = warp_perspective_from_corners(original_bgr, corners)
        cropped = (
            baseline_bgr.shape[:2] != original_bgr.shape[:2] or boundary_applied
        )
        history.append(
            ProcessingHistoryEntry(
                step="boundaries",
                label="Photograph boundaries & perspective corrected",
                applied=cropped,
                detail=(
                    f"Isolated print to {baseline_bgr.shape[1]} x {baseline_bgr.shape[0]} preserving natural aspect ratio."
                    if cropped
                    else "Full frame retained without distortion."
                ),
            )
        )
    else:
        baseline_bgr = original_bgr.copy()
        history.append(
            ProcessingHistoryEntry(
                step="boundaries",
                label="Perspective correction skipped",
                applied=False,
                detail="Original framing kept as requested.",
            )
        )

    working = baseline_bgr.copy()

    # Step 2: Face protection detection (never alters faces!)
    face_out = detect_faces_for_protection(baseline_bgr)
    if len(face_out.regions) > 0:
        history.append(
            ProcessingHistoryEntry(
                step="face_guard",
                label=f"Facial preservation safeguard active ({len(face_out.regions)} region{'s' if len(face_out.regions) > 1 else ''})",
                applied=True,
                detail="Protected facial geometry, expressions, and skin texture from aggressive smoothing or sharpening.",
            )
        )

    # Resolve effective slider weights per mode so modes stay distinct and honest
    if settings.mode == "faithful":
        eff_glare = min(settings.glare_reduction, 45)
        eff_illum = min(settings.illumination_correction, 20)
        eff_denoise = 0
        eff_clarity = min(settings.clarity, 12)
        eff_sharpen = 0
        allow_upscale = False
    elif settings.mode == "gentle":
        eff_glare = settings.glare_reduction
        eff_illum = settings.illumination_correction
        eff_denoise = min(settings.denoising, 45)
        eff_clarity = min(settings.clarity, 45)
        eff_sharpen = min(settings.sharpening, 38)
        allow_upscale = False
    else:  # advanced
        eff_glare = settings.glare_reduction
        eff_illum = settings.illumination_correction
        eff_denoise = settings.denoising
        eff_clarity = settings.clarity
        eff_sharpen = settings.sharpening
        allow_upscale = settings.upscale_2x

    # Step 3: Conservative glare reduction
    glare_info = analyze_glare(working, face_out.protection_mask)
    working, glare_outcome = reduce_glare_conservatively(
        working, glare_info, eff_glare, face_out.protection_mask
    )
    history.append(
        ProcessingHistoryEntry(
            step="glare",
            label=f"Glare analysis: {glare_outcome}",
            applied=glare_outcome in ("Successfully reduced", "Partially reduced"),
            detail=(
                f"Detected {glare_info.glare_area_pct:.1f}% specular area; applied localized highlight attenuation."
                if glare_outcome in ("Successfully reduced", "Partially reduced")
                else (
                    "Glare completely clipped underlying paper pixels; avoided fabricating hidden details."
                    if glare_outcome == "Cannot be reliably recovered"
                    else "No significant glossy glare detected."
                )
            ),
        )
    )

    # Step 4: Gentle capture illumination leveling
    if eff_illum > 0:
        working = _apply_illumination_leveling(working, eff_illum)
        history.append(
            ProcessingHistoryEntry(
                step="illumination",
                label="Capture illumination balanced",
                applied=True,
                detail=f"Applied gentle room-light falloff balancing (strength {eff_illum}%).",
            )
        )

    # Step 5: Edge-aware denoising (preserving faces & grain)
    if eff_denoise > 0:
        working = _apply_edge_aware_denoising(
            working, eff_denoise, face_out.protection_mask
        )
        history.append(
            ProcessingHistoryEntry(
                step="denoise",
                label="Mild capture noise reduced",
                applied=True,
                detail=f"Edge-aware denoising at {eff_denoise}% (reduced over facial regions to retain natural texture).",
            )
        )

    # Step 6: Conservative clarity & halo-safe sharpening
    if eff_clarity > 0 or eff_sharpen > 0:
        working = _apply_conservative_clarity_and_sharpening(
            working, eff_clarity, eff_sharpen, face_out.protection_mask
        )
        history.append(
            ProcessingHistoryEntry(
                step="clarity",
                label="Conservative clarity & sharpness applied",
                applied=True,
                detail=f"Clarity {eff_clarity}%, halo-safe sharpening {eff_sharpen}% (skin & smooth regions protected).",
            )
        )

    # Step 7: Original color profile preservation
    if settings.color_preservation:
        working = _preserve_original_color_profile(working, baseline_bgr)
        history.append(
            ProcessingHistoryEntry(
                step="color",
                label="Original color appearance preserved",
                applied=True,
                detail="Matched CIELAB chromaticity and vintage warmth back to the original photograph.",
            )
        )

    # Step 8: Optional 2x Lanczos upscaling (Advanced mode only, explicitly disclosed)
    upscaled = False
    if allow_upscale and max(working.shape[:2]) <= 3200:
        new_w = working.shape[1] * 2
        new_h = working.shape[0] * 2
        working = cv2.resize(working, (new_w, new_h), interpolation=cv2.INTER_LANCZOS4)
        upscaled = True
        history.append(
            ProcessingHistoryEntry(
                step="upscale",
                label=f"High-quality 2x resampling ({new_w} x {new_h})",
                applied=True,
                detail="Increased output pixel dimensions via Lanczos4 resampling without inventing unrecorded detail.",
            )
        )

    return EnhancementOutput(
        baseline_bgr=baseline_bgr,
        processed_bgr=working,
        face_mask=face_out.protection_mask,
        face_boxes=face_out.regions,
        face_warning=face_out.detail_warning,
        glare_outcome=glare_outcome,
        history=history,
        upscaled=upscaled,
    )
