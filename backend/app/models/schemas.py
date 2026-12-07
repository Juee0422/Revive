"""Pydantic schemas for the REVIVE photo digitization and restoration API."""

from typing import Literal, Optional
from pydantic import BaseModel, Field


class CornerPoint(BaseModel):
    """Normalized corner coordinate in [0.0, 1.0] relative to image width/height."""

    x: float = Field(..., ge=0.0, le=1.0)
    y: float = Field(..., ge=0.0, le=1.0)


class BoundaryDetectionResult(BaseModel):
    """Result of printed photograph boundary detection inside a capture frame."""

    detected: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    corners: list[CornerPoint] = Field(..., min_length=4, max_length=4)
    photo_area_ratio: float = Field(..., ge=0.0, le=1.0)
    tilt_degrees: float
    edges_clipped: bool
    messages: list[str] = Field(default_factory=list)


class FaceRegionInfo(BaseModel):
    """Detected face bounding box (normalized) for preservation protection only."""

    x: float
    y: float
    width: float
    height: float
    sharpness: float
    is_low_detail: bool


class PhotoAnalysisReport(BaseModel):
    """Honest, measurement-backed pre-processing analysis report."""

    width: int
    height: int
    megapixels: float
    aspect_ratio: str
    is_low_resolution: bool
    is_monochrome: bool

    # Technical quality measurements
    sharpness_score: float
    blur_type: Literal["sharp", "natural_soft", "defocus_blur", "motion_blur"]
    noise_level: Literal["low", "moderate", "high"]
    estimated_film_grain: bool
    exposure_status: Literal["balanced", "underexposed", "overexposed", "uneven_illumination"]
    mean_brightness: float
    highlight_clipping_pct: float
    shadow_clipping_pct: float
    color_cast_warmth: float

    # Glare & capture defects
    glare_severity: Literal["none", "low", "moderate", "severe"]
    glare_area_pct: float
    unrecoverable_glare_pct: float

    # Boundary & framing
    boundary_detection: BoundaryDetectionResult

    # Face preservation
    faces_detected: int
    face_regions: list[FaceRegionInfo] = Field(default_factory=list)
    face_detail_warning: Optional[str] = None

    # Recommendations
    recommended_mode: Literal["faithful", "gentle", "advanced"]
    recommended_actions: list[str] = Field(default_factory=list)
    guidance_messages: list[str] = Field(default_factory=list)


class ScanFrameAnalysis(BaseModel):
    """Real-time camera frame guidance metrics."""

    status: Literal["adjusting", "detecting", "almost_ready", "ready_to_capture"]
    guidance: str
    boundary_detected: bool
    corners: Optional[list[CornerPoint]] = None
    photo_area_ratio: float
    tilt_degrees: float
    brightness: float
    glare_detected: bool
    is_blurry: bool
    edges_clipped: bool


EnhancementMode = Literal["faithful", "gentle", "advanced"]


class ProcessingSettings(BaseModel):
    """Reversible, preservation-first processing parameters."""

    mode: EnhancementMode = "faithful"
    corners: Optional[list[CornerPoint]] = Field(default=None, min_length=4, max_length=4)
    apply_perspective_correction: bool = True
    glare_reduction: int = Field(default=35, ge=0, le=100)
    clarity: int = Field(default=20, ge=0, le=100)
    denoising: int = Field(default=15, ge=0, le=100)
    sharpening: int = Field(default=15, ge=0, le=100)
    illumination_correction: int = Field(default=25, ge=0, le=100)
    color_preservation: bool = True
    upscale_2x: bool = False


class QualityAuditResult(BaseModel):
    """Original-vs-processed fidelity & preservation audit."""

    ssim: float
    psnr_db: float
    mean_delta_e: float
    face_mean_delta_e: Optional[float] = None
    face_ssim: Optional[float] = None
    aspect_ratio_preserved: bool
    edge_preservation_ratio: float
    highlight_clipping_delta_pct: float
    shadow_clipping_delta_pct: float
    warnings: list[str] = Field(default_factory=list)
    safeguard_passed: bool


class ProcessingHistoryEntry(BaseModel):
    """Transparent step record in the processing history."""

    step: str
    label: str
    applied: bool
    detail: str


class PreservationReport(BaseModel):
    """Plain-language summary of verified operations before export."""

    boundaries_status: str
    perspective_status: str
    glare_status: Literal["Not needed", "Successfully reduced", "Partially reduced", "Cannot be reliably recovered", "Skipped by user"]
    noise_status: str
    color_appearance: str
    facial_modifications: str
    composition_status: str
    generative_reconstruction: str
    original_source_status: str
    upscaling_note: Optional[str] = None


class PhotoUploadResponse(BaseModel):
    """Response after uploading and validating an image."""

    photo_id: str
    filename: str
    original_url: str
    preview_url: str
    analysis: PhotoAnalysisReport
    default_settings: ProcessingSettings


class ProcessPhotoRequest(BaseModel):
    """Request payload for processing a stored photo_id."""

    photo_id: str
    settings: ProcessingSettings


class ProcessPhotoResponse(BaseModel):
    """Complete result from running the preservation-first pipeline."""

    photo_id: str
    processed_url: str
    baseline_url: str
    original_url: str
    original_dimensions: tuple[int, int]
    processed_dimensions: tuple[int, int]
    processed_file_size_bytes: int
    settings_used: ProcessingSettings
    glare_outcome: Literal["Not needed", "Successfully reduced", "Partially reduced", "Cannot be reliably recovered", "Skipped by user"]
    audit: QualityAuditResult
    history: list[ProcessingHistoryEntry]
    preservation_report: PreservationReport
    face_warning: Optional[str] = None


class AlbumCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: Optional[str] = Field(default="", max_length=240)


class AlbumUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=240)


class AlbumItem(BaseModel):
    id: str
    name: str
    description: str
    created_at: str
    photo_count: int = 0


class MemoryCreate(BaseModel):
    photo_id: str
    title: str = Field(..., min_length=1, max_length=120)
    caption: str = Field(default="", max_length=500)
    date_label: str = Field(default="", max_length=60)
    occasion: str = Field(default="", max_length=80)
    album_id: Optional[str] = None


class MemoryUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    caption: Optional[str] = Field(default=None, max_length=500)
    date_label: Optional[str] = Field(default=None, max_length=60)
    occasion: Optional[str] = Field(default=None, max_length=80)
    album_id: Optional[str] = None


class MemoryItem(BaseModel):
    id: str
    photo_id: str
    title: str
    caption: str
    date_label: str
    occasion: str
    album_id: Optional[str] = None
    album_name: Optional[str] = None
    original_url: str
    processed_url: str
    width: int
    height: int
    created_at: str
