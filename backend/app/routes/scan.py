"""Scan analysis and photograph boundary detection routes."""

from fastapi import APIRouter, File, HTTPException, UploadFile

from app.models.schemas import BoundaryDetectionResult, ScanFrameAnalysis
from app.services.image_analysis import analyze_live_scan_frame
from app.services.image_validation import ImageValidationError, validate_and_decode_image
from app.services.photo_detection import detect_photo_boundaries

router = APIRouter(prefix="/api/scan", tags=["scan"])


@router.post("/analyze", response_model=ScanFrameAnalysis)
async def analyze_scan_frame(file: UploadFile = File(...)) -> ScanFrameAnalysis:
    """Analyze a camera frame for alignment, glare, lighting, blur, and boundaries."""
    raw = await file.read()
    try:
        validated = validate_and_decode_image(raw, file.filename or "frame.jpg")
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return analyze_live_scan_frame(validated.bgr)


@router.post("/detect-boundaries", response_model=BoundaryDetectionResult)
async def detect_boundaries(file: UploadFile = File(...)) -> BoundaryDetectionResult:
    """Detect the four corner boundaries of the printed photograph inside the frame."""
    raw = await file.read()
    try:
        validated = validate_and_decode_image(raw, file.filename or "photo.jpg")
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return detect_photo_boundaries(validated.bgr)
