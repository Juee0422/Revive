"""Conservative glare & specular reflection analysis and localized attenuation."""

from dataclasses import dataclass
from typing import Literal, Tuple

import cv2
import numpy as np


GlareSeverity = Literal["none", "low", "moderate", "severe"]
GlareOutcome = Literal[
    "Not needed",
    "Successfully reduced",
    "Partially reduced",
    "Cannot be reliably recovered",
    "Skipped by user",
]


@dataclass
class GlareAnalysis:
    severity: GlareSeverity
    glare_area_pct: float
    unrecoverable_pct: float
    recoverable_mask: np.ndarray  # float32 [0..1]
    clipped_mask: np.ndarray  # bool HxW


def analyze_glare(
    bgr: np.ndarray, face_protection_mask: np.ndarray | None = None
) -> GlareAnalysis:
    """Distinguish glossy specular glare from naturally bright areas inside the photograph."""
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    _, s_ch, v_ch = cv2.split(hsv)

    # Local background luminance (large window) to identify local specular spikes vs uniform bright sky
    k_bg = max(31, (min(h, w) // 10) | 1)
    local_v = cv2.GaussianBlur(v_ch, (k_bg, k_bg), 0)
    local_spike = v_ch - local_v

    # Specular glossy glare: very bright, desaturated, and noticeably brighter than local surroundings
    raw_glare = (
        ((v_ch > 218.0) & (s_ch < 38.0) & (local_spike > 18.0))
        | ((v_ch > 240.0) & (s_ch < 22.0) & (local_spike > 8.0))
    ).astype(np.float32)

    # Clipped blowout: all RGB channels >= 251 (information genuinely lost)
    clipped = np.all(bgr >= 251, axis=2) & (local_spike > 10.0)

    # Exclude small isolated highlights (< 0.12% contiguous) or refine via morphology
    kernel = np.ones((5, 5), np.uint8)
    cleaned = cv2.morphologyEx(raw_glare, cv2.MORPH_OPEN, kernel)
    cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))

    # Do not aggressively target bright facial teeth/eyes — attenuate mask inside face regions
    if face_protection_mask is not None:
        cleaned = cleaned * (1.0 - 0.75 * face_protection_mask)

    blur_k = max(11, (min(h, w) // 40) | 1)
    soft_mask = cv2.GaussianBlur(cleaned, (blur_k, blur_k), 0)
    soft_mask = np.clip(soft_mask, 0.0, 1.0)

    total_px = float(h * w)
    glare_area_pct = float(np.sum(cleaned > 0.35) / total_px * 100.0)
    unrecoverable_pct = float(np.sum(clipped & (cleaned > 0.35)) / total_px * 100.0)

    if glare_area_pct < 0.35:
        severity: GlareSeverity = "none"
    elif glare_area_pct < 2.5:
        severity = "low"
    elif glare_area_pct < 8.0:
        severity = "moderate"
    else:
        severity = "severe"

    return GlareAnalysis(
        severity=severity,
        glare_area_pct=round(glare_area_pct, 2),
        unrecoverable_pct=round(unrecoverable_pct, 2),
        recoverable_mask=soft_mask,
        clipped_mask=clipped,
    )


def reduce_glare_conservatively(
    bgr: np.ndarray,
    glare_info: GlareAnalysis,
    strength: int,
    face_protection_mask: np.ndarray | None = None,
) -> Tuple[np.ndarray, GlareOutcome]:
    """Conservatively attenuate glossy reflections without inventing missing details."""
    if glare_info.severity == "none" or glare_info.glare_area_pct < 0.35:
        return bgr.copy(), "Not needed"

    if strength <= 0:
        return bgr.copy(), "Skipped by user"

    # If the glare is overwhelmingly clipped (>65% of glare is pure saturated white), refuse fabrication
    if glare_info.glare_area_pct > 0.5 and (
        glare_info.unrecoverable_pct / max(0.01, glare_info.glare_area_pct)
    ) > 0.65:
        # Apply only ultra-gentle highlight rolloff on the feather border, report honestly
        alpha = (strength / 100.0) * 0.25
        lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
        l_ch, a_ch, b_ch = cv2.split(lab)
        l_att = l_ch - glare_info.recoverable_mask * alpha * np.maximum(0.0, l_ch - 185.0)
        lab_out = cv2.merge([np.clip(l_att, 0, 255), a_ch, b_ch]).astype(np.uint8)
        return cv2.cvtColor(lab_out, cv2.COLOR_LAB2BGR), "Cannot be reliably recovered"

    # Localized specular-veil attenuation in CIELAB luminance + local contrast recovery
    norm_strength = float(np.clip(strength / 100.0, 0.0, 1.0))
    mask = glare_info.recoverable_mask.copy()
    if face_protection_mask is not None:
        # Extra caution near faces
        mask = mask * (1.0 - 0.65 * face_protection_mask)

    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    l_ch, a_ch, b_ch = cv2.split(lab)

    # Estimate surrounding non-glare luminance target via large Gaussian blur weighted inversely by mask
    inv_mask = 1.0 - np.clip(mask * 1.15, 0.0, 0.98)
    k_ref = max(41, (min(bgr.shape[:2]) // 8) | 1)
    num = cv2.GaussianBlur(l_ch * inv_mask, (k_ref, k_ref), 0)
    den = np.maximum(1e-3, cv2.GaussianBlur(inv_mask, (k_ref, k_ref), 0))
    local_ref_l = num / den

    # Pull elevated glare luminance gently toward local reference + retain underlying micro-texture
    excess_l = np.maximum(0.0, l_ch - local_ref_l)
    reduction_factor = 0.62 * norm_strength
    l_recovered = l_ch - mask * reduction_factor * excess_l

    # Gently restore local micro-contrast inside mild semi-transparent glare veil using local CLAHE blend
    clahe = cv2.createCLAHE(clipLimit=1.4, tileGridSize=(8, 8))
    l_clahe = clahe.apply(np.clip(l_recovered, 0, 255).astype(np.uint8)).astype(np.float32)
    l_final = l_recovered * (1.0 - mask * 0.25 * norm_strength) + l_clahe * (
        mask * 0.25 * norm_strength
    )

    # Also restore attenuated chroma slightly where white glare washed out existing tint (never over clipped)
    non_clipped = (~glare_info.clipped_mask).astype(np.float32)
    chroma_boost = 1.0 + mask * non_clipped * 0.18 * norm_strength
    a_final = 128.0 + (a_ch - 128.0) * chroma_boost
    b_final = 128.0 + (b_ch - 128.0) * chroma_boost

    merged = cv2.merge(
        [
            np.clip(l_final, 0, 255),
            np.clip(a_final, 0, 255),
            np.clip(b_final, 0, 255),
        ]
    ).astype(np.uint8)
    out_bgr = cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

    if glare_info.unrecoverable_pct > 0.35 or glare_info.severity == "severe":
        return out_bgr, "Partially reduced"
    return out_bgr, "Successfully reduced"
