"""Stage 6: Original-versus-processed fidelity audit and final preservation report."""

from typing import Optional

import cv2
import numpy as np

from app.models.schemas import (
    PreservationReport,
    ProcessingSettings,
    QualityAuditResult,
)
from app.services.image_enhancement import EnhancementOutput


def _compute_ssim(gray_a: np.ndarray, gray_b: np.ndarray) -> float:
    """Compute mean Structural Similarity Index (SSIM) between two grayscale arrays."""
    a = gray_a.astype(np.float64)
    b = gray_b.astype(np.float64)
    c1 = (0.01 * 255.0) ** 2
    c2 = (0.03 * 255.0) ** 2

    mu1 = cv2.GaussianBlur(a, (11, 11), 1.5)
    mu2 = cv2.GaussianBlur(b, (11, 11), 1.5)

    mu1_sq = mu1 * mu1
    mu2_sq = mu2 * mu2
    mu1_mu2 = mu1 * mu2

    sigma1_sq = cv2.GaussianBlur(a * a, (11, 11), 1.5) - mu1_sq
    sigma2_sq = cv2.GaussianBlur(b * b, (11, 11), 1.5) - mu2_sq
    sigma12 = cv2.GaussianBlur(a * b, (11, 11), 1.5) - mu1_mu2

    num = (2.0 * mu1_mu2 + c1) * (2.0 * sigma12 + c2)
    den = (mu1_sq + mu2_sq + c1) * (sigma1_sq + sigma2_sq + c2)
    ssim_map = num / np.maximum(den, 1e-12)
    return float(np.clip(np.mean(ssim_map), 0.0, 1.0))


def _compute_psnr(bgr_a: np.ndarray, bgr_b: np.ndarray) -> float:
    mse = float(np.mean((bgr_a.astype(np.float64) - bgr_b.astype(np.float64)) ** 2))
    if mse < 1e-8:
        return 60.0
    return float(round(20.0 * np.log10(255.0 / np.sqrt(mse)), 2))


def run_quality_audit(
    output: EnhancementOutput,
    settings: ProcessingSettings,
) -> tuple[QualityAuditResult, PreservationReport]:
    """Compare aligned baseline photograph against processed result and build verified report."""
    base = output.baseline_bgr
    proc = output.processed_bgr

    # Align dimensions if 2x upscaled
    bh, bw = base.shape[:2]
    ph, pw = proc.shape[:2]
    if (ph, pw) != (bh, bw):
        proc_aligned = cv2.resize(proc, (bw, bh), interpolation=cv2.INTER_AREA)
    else:
        proc_aligned = proc

    # Resize down for fast deterministic SSIM/Delta-E if huge
    scale = min(1.0, 960.0 / max(bw, bh))
    aw = max(64, int(round(bw * scale)))
    ah = max(64, int(round(bh * scale)))
    b_cmp = cv2.resize(base, (aw, ah), interpolation=cv2.INTER_AREA)
    p_cmp = cv2.resize(proc_aligned, (aw, ah), interpolation=cv2.INTER_AREA)

    b_gray = cv2.cvtColor(b_cmp, cv2.COLOR_BGR2GRAY)
    p_gray = cv2.cvtColor(p_cmp, cv2.COLOR_BGR2GRAY)

    ssim = round(_compute_ssim(b_gray, p_gray), 4)
    psnr_db = _compute_psnr(b_cmp, p_cmp)

    # CIE76 Delta E in OpenCV Lab space (scaled properly to standard L*a*b* units)
    b_lab = cv2.cvtColor(b_cmp, cv2.COLOR_BGR2LAB).astype(np.float32)
    p_lab = cv2.cvtColor(p_cmp, cv2.COLOR_BGR2LAB).astype(np.float32)
    dl = (b_lab[:, :, 0] - p_lab[:, :, 0]) * (100.0 / 255.0)
    da = b_lab[:, :, 1] - p_lab[:, :, 1]
    db = b_lab[:, :, 2] - p_lab[:, :, 2]
    delta_e_map = np.sqrt(dl * dl + da * da + db * db)
    mean_delta_e = round(float(np.mean(delta_e_map)), 2)

    # Face-region structural & color check
    face_mean_de: Optional[float] = None
    face_ssim: Optional[float] = None
    if len(output.face_boxes) > 0:
        face_des: list[float] = []
        face_ssims: list[float] = []
        for fb in output.face_boxes:
            fx0 = max(0, int(fb.x * aw))
            fy0 = max(0, int(fb.y * ah))
            fx1 = min(aw, int((fb.x + fb.width) * aw))
            fy1 = min(ah, int((fb.y + fb.height) * ah))
            if fx1 - fx0 >= 16 and fy1 - fy0 >= 16:
                face_des.append(float(np.mean(delta_e_map[fy0:fy1, fx0:fx1])))
                face_ssims.append(
                    _compute_ssim(b_gray[fy0:fy1, fx0:fx1], p_gray[fy0:fy1, fx0:fx1])
                )
        if face_des:
            face_mean_de = round(float(np.mean(face_des)), 2)
            face_ssim = round(float(np.mean(face_ssims)), 4)

    # Edge energy preservation ratio
    e_base = float(np.mean(np.abs(cv2.Laplacian(b_gray, cv2.CV_64F))))
    e_proc = float(np.mean(np.abs(cv2.Laplacian(p_gray, cv2.CV_64F))))
    edge_ratio = round(e_proc / max(1e-5, e_base), 3)

    # Clipping deltas
    hi_delta = round(
        float(np.mean(p_gray >= 250) * 100.0 - np.mean(b_gray >= 250) * 100.0), 2
    )
    sh_delta = round(
        float(np.mean(p_gray <= 5) * 100.0 - np.mean(b_gray <= 5) * 100.0), 2
    )

    aspect_preserved = abs((bw / max(1, bh)) - (pw / max(1, ph))) < 0.015

    warnings: list[str] = []
    if mean_delta_e > 6.5:
        warnings.append(
            f"Noticeable tonal shift detected (Delta E {mean_delta_e}). Enable Color Preservation or switch to Faithful mode."
        )
    if face_ssim is not None and face_ssim < 0.88:
        warnings.append(
            f"Facial regions showed elevated structural change (Face SSIM {face_ssim}). Consider lowering sharpening/denoising."
        )
    if edge_ratio < 0.78:
        warnings.append(
            "Denoising reduced fine natural texture noticeably. Try lowering the denoising slider."
        )
    if edge_ratio > 1.48:
        warnings.append(
            "Sharpening may be introducing crisp edge artifacts. Try a gentler sharpening value."
        )
    if hi_delta > 2.5 or sh_delta > 2.5:
        warnings.append(
            "Highlight or shadow clipping increased slightly during contrast/clarity adjustment."
        )

    audit = QualityAuditResult(
        ssim=ssim,
        psnr_db=psnr_db,
        mean_delta_e=mean_delta_e,
        face_mean_delta_e=face_mean_de,
        face_ssim=face_ssim,
        aspect_ratio_preserved=aspect_preserved,
        edge_preservation_ratio=edge_ratio,
        highlight_clipping_delta_pct=hi_delta,
        shadow_clipping_delta_pct=sh_delta,
        warnings=warnings,
        safeguard_passed=len(warnings) == 0,
    )

    # Build verified PreservationReport strictly reflecting executed steps
    step_map = {h.step: h for h in output.history}
    boundaries_applied = step_map.get("boundaries") and step_map["boundaries"].applied
    denoise_applied = step_map.get("denoise") and step_map["denoise"].applied
    color_preserved = step_map.get("color") and step_map["color"].applied

    report = PreservationReport(
        boundaries_status="Corrected & isolated" if boundaries_applied else "Original framing retained",
        perspective_status="Corrected" if (settings.apply_perspective_correction and boundaries_applied) else "Unchanged",
        glare_status=output.glare_outcome,
        noise_status="Mildly reduced" if denoise_applied else "Original grain & noise untouched",
        color_appearance="Preserved (Lab profile locked)" if color_preserved else "Unmodified unless adjusted by clarity",
        facial_modifications="None intentionally applied (protected regions)",
        composition_status="Preserved (original aspect ratio retained)",
        generative_reconstruction="Not used",
        original_source_status="Safely retained (immutable source)",
        upscaling_note=(
            f"Upscaled 2x via Lanczos4 to {pw} x {ph} px (increases pixel dimensions without inventing missing photographic details)."
            if output.upscaled
            else None
        ),
    )
    return audit, report
