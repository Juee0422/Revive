"""Photograph upload, preservation-first processing, comparison, and export routes."""

import uuid
from pathlib import Path
from typing import Literal

import cv2
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.responses import Response

from app.models.schemas import (
    ProcessPhotoRequest,
    ProcessPhotoResponse,
    PhotoUploadResponse,
)
from app.services.image_analysis import analyze_photograph
from app.services.image_enhancement import run_preservation_pipeline
from app.services.image_validation import (
    ImageValidationError,
    encode_bgr_bytes,
    validate_and_decode_image,
)
from app.services.quality_audit import run_quality_audit
from app.services.storage import (
    delete_photo_record,
    get_photo_record,
    save_derived_images,
    save_original_photo,
)

router = APIRouter(prefix="/api/photo", tags=["photo"])


def _load_bgr(path_str: str) -> cv2.typing.MatLike:
    img = cv2.imread(path_str, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=404, detail="Stored photograph image could not be read.")
    return img


def _load_icc(rec: dict) -> bytes | None:
    icc_path = rec.get("icc_path")
    if icc_path and Path(icc_path).exists():
        return Path(icc_path).read_bytes()
    return None


@router.post("/upload", response_model=PhotoUploadResponse)
async def upload_photo(file: UploadFile = File(...)) -> PhotoUploadResponse:
    """Validate, correct EXIF orientation, retain immutable original, and run pre-processing analysis."""
    raw = await file.read()
    filename = file.filename or "photograph.jpg"
    try:
        validated = validate_and_decode_image(raw, filename)
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    photo_id = str(uuid.uuid4())[:12]
    original_png = encode_bgr_bytes(
        validated.bgr, fmt="PNG", icc_profile=validated.icc_profile
    )
    save_original_photo(
        photo_id=photo_id,
        filename=filename,
        png_bytes=original_png,
        width=validated.width,
        height=validated.height,
        icc_profile=validated.icc_profile,
    )

    analysis, default_settings = analyze_photograph(validated.bgr)

    # Also compute initial default processed output immediately so preview is ready
    output = run_preservation_pipeline(validated.bgr, default_settings)
    baseline_bytes = encode_bgr_bytes(
        output.baseline_bgr, fmt="PNG", icc_profile=validated.icc_profile
    )
    processed_bytes = encode_bgr_bytes(
        output.processed_bgr, fmt="PNG", icc_profile=validated.icc_profile
    )
    ph, pw = output.processed_bgr.shape[:2]
    save_derived_images(photo_id, baseline_bytes, processed_bytes, pw, ph)

    return PhotoUploadResponse(
        photo_id=photo_id,
        filename=filename,
        original_url=f"/api/photo/{photo_id}/original",
        preview_url=f"/api/photo/{photo_id}",
        analysis=analysis,
        default_settings=default_settings,
    )


@router.post("/process", response_model=ProcessPhotoResponse)
async def process_photo(payload: ProcessPhotoRequest) -> ProcessPhotoResponse:
    """Run the preservation-first processing pipeline on a derived copy of the immutable original."""
    rec = get_photo_record(payload.photo_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Photograph session not found.")

    orig_bgr = _load_bgr(rec["original_path"])
    icc_profile = _load_icc(rec)
    oh, ow = orig_bgr.shape[:2]

    output = run_preservation_pipeline(orig_bgr, payload.settings)
    audit, report = run_quality_audit(output, payload.settings)

    baseline_bytes = encode_bgr_bytes(output.baseline_bgr, fmt="PNG", icc_profile=icc_profile)
    processed_bytes = encode_bgr_bytes(output.processed_bgr, fmt="PNG", icc_profile=icc_profile)
    ph, pw = output.processed_bgr.shape[:2]
    save_derived_images(payload.photo_id, baseline_bytes, processed_bytes, pw, ph)

    return ProcessPhotoResponse(
        photo_id=payload.photo_id,
        processed_url=f"/api/photo/{payload.photo_id}",
        baseline_url=f"/api/photo/{payload.photo_id}/baseline",
        original_url=f"/api/photo/{payload.photo_id}/original",
        original_dimensions=(ow, oh),
        processed_dimensions=(pw, ph),
        processed_file_size_bytes=len(processed_bytes),
        settings_used=payload.settings,
        glare_outcome=output.glare_outcome,
        audit=audit,
        history=output.history,
        preservation_report=report,
        face_warning=output.face_warning,
    )


@router.post("/compare", response_model=ProcessPhotoResponse)
async def compare_photo(payload: ProcessPhotoRequest) -> ProcessPhotoResponse:
    """Process and return comparison-aligned baseline/processed references and audit metrics."""
    return await process_photo(payload)


@router.get("/{photo_id}")
async def get_processed_photo(photo_id: str) -> Response:
    """Return the latest processed photograph PNG."""
    rec = get_photo_record(photo_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    path = Path(rec["processed_path"] or rec["original_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Processed photograph file missing.")
    return Response(
        content=path.read_bytes(),
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )


@router.get("/{photo_id}/original")
async def get_original_photo(photo_id: str) -> Response:
    """Return the untouched immutable original photograph."""
    rec = get_photo_record(photo_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    path = Path(rec["original_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Original photograph file missing.")
    return Response(
        content=path.read_bytes(),
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )


@router.get("/{photo_id}/baseline")
async def get_baseline_photo(photo_id: str) -> Response:
    """Return the perspective-corrected, unenhanced baseline crop for aligned comparison."""
    rec = get_photo_record(photo_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    path = Path(rec["baseline_path"] or rec["original_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Baseline photograph file missing.")
    return Response(
        content=path.read_bytes(),
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )


@router.get("/{photo_id}/export")
async def export_photo(
    photo_id: str,
    format: Literal["jpeg", "png"] = Query("jpeg"),
    quality: int = Query(95, ge=60, le=100),
    variant: Literal["processed", "original"] = Query("processed"),
) -> Response:
    """Export the processed or original photograph in JPEG or PNG with exact dimensions."""
    rec = get_photo_record(photo_id)
    if not rec:
        raise HTTPException(status_code=404, detail="Photograph not found.")

    target_path = (
        rec["original_path"]
        if variant == "original"
        else (rec["processed_path"] or rec["original_path"])
    )
    bgr = _load_bgr(target_path)
    icc = _load_icc(rec)
    ext = "jpg" if format == "jpeg" else "png"
    media_type = "image/jpeg" if format == "jpeg" else "image/png"

    encoded = encode_bgr_bytes(bgr, fmt=format.upper(), quality=quality, icc_profile=icc)
    stem = Path(rec["filename"]).stem or "revive_memory"
    safe_stem = "".join(c for c in stem if c.isalnum() or c in ("-", "_")) or "revive_memory"
    suffix = "original" if variant == "original" else "revived"
    download_name = f"{safe_stem}_{suffix}.{ext}"

    return Response(
        content=encoded,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{download_name}"',
            "X-Image-Width": str(bgr.shape[1]),
            "X-Image-Height": str(bgr.shape[0]),
            "X-File-Size-Bytes": str(len(encoded)),
        },
    )


@router.delete("/{photo_id}")
async def remove_photo(photo_id: str) -> dict:
    """Delete an uploaded photograph and all derived copies."""
    deleted = delete_photo_record(photo_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Photograph not found.")
    return {"deleted": True, "photo_id": photo_id}
