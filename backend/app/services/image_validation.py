"""Stage 1: Image validation, EXIF orientation correction, and ICC profile preservation."""

import io
from dataclasses import dataclass
from typing import Optional

import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
    HEIF_SUPPORTED = True
except ImportError:
    HEIF_SUPPORTED = False

MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB
MIN_DIMENSION_PX = 64
MAX_DIMENSION_PX = 12000
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "HEIF", "HEIC", "MPO", "TIFF", "BMP"}


class ImageValidationError(ValueError):
    """Raised when an uploaded file fails validation."""


@dataclass
class ValidatedImage:
    """Validated, EXIF-corrected image ready for deterministic processing."""

    bgr: np.ndarray
    rgb: np.ndarray
    width: int
    height: int
    source_format: str
    icc_profile: Optional[bytes]
    exif_rotated: bool


def validate_and_decode_image(raw_bytes: bytes, filename: str = "") -> ValidatedImage:
    """Validate uploaded bytes, correct EXIF orientation, and preserve ICC profile."""
    if not raw_bytes:
        raise ImageValidationError("The uploaded file is empty.")

    if len(raw_bytes) > MAX_FILE_SIZE_BYTES:
        mb = len(raw_bytes) / (1024 * 1024)
        raise ImageValidationError(
            f"File size ({mb:.1f} MB) exceeds the 25 MB upload limit."
        )

    try:
        pil_img = Image.open(io.BytesIO(raw_bytes))
        pil_img.load()
    except UnidentifiedImageError as exc:
        ext = filename.rsplit(".", 1)[-1].upper() if "." in filename else "unknown"
        if ext in {"HEIC", "HEIF"} and not HEIF_SUPPORTED:
            raise ImageValidationError(
                "HEIC/HEIF decoding is unavailable on this server. Please convert to JPEG or PNG."
            ) from exc
        raise ImageValidationError(
            "Unsupported or corrupted image file. Please upload a JPEG, PNG, WebP, or HEIC photograph."
        ) from exc
    except Exception as exc:
        raise ImageValidationError(f"Could not decode image: {exc}") from exc

    source_format = (pil_img.format or "JPEG").upper()
    if source_format not in ALLOWED_FORMATS:
        raise ImageValidationError(
            f"Unsupported image format '{source_format}'. Supported formats: JPEG, PNG, WebP, HEIC."
        )

    exif_orientation = pil_img.getexif().get(274, 1)
    exif_rotated = exif_orientation != 1
    icc_profile = pil_img.info.get("icc_profile")

    # Apply EXIF orientation without altering aspect ratio or colors
    pil_img = ImageOps.exif_transpose(pil_img)

    # Convert palette / RGBA / grayscale cleanly into RGB for processing
    if pil_img.mode == "RGBA":
        background = Image.new("RGB", pil_img.size, (248, 245, 239))
        background.paste(pil_img, mask=pil_img.split()[3])
        pil_img = background
    elif pil_img.mode != "RGB":
        pil_img = pil_img.convert("RGB")

    width, height = pil_img.size
    if width < MIN_DIMENSION_PX or height < MIN_DIMENSION_PX:
        raise ImageValidationError(
            f"Image dimensions ({width} x {height}) are too small. Minimum size is {MIN_DIMENSION_PX} x {MIN_DIMENSION_PX} pixels."
        )
    if width > MAX_DIMENSION_PX or height > MAX_DIMENSION_PX:
        raise ImageValidationError(
            f"Image dimensions ({width} x {height}) exceed maximum supported {MAX_DIMENSION_PX} pixels."
        )

    rgb = np.array(pil_img, dtype=np.uint8)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    return ValidatedImage(
        bgr=bgr,
        rgb=rgb,
        width=width,
        height=height,
        source_format=source_format,
        icc_profile=icc_profile,
        exif_rotated=exif_rotated,
    )


def encode_bgr_bytes(
    bgr: np.ndarray,
    fmt: str = "PNG",
    quality: int = 95,
    icc_profile: Optional[bytes] = None,
) -> bytes:
    """Encode a BGR numpy array to JPEG or PNG bytes preserving ICC color profile."""
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)
    buf = io.BytesIO()
    fmt_upper = fmt.upper()
    save_kwargs: dict = {}
    if icc_profile:
        save_kwargs["icc_profile"] = icc_profile

    if fmt_upper in {"JPG", "JPEG"}:
        pil_img.save(
            buf,
            format="JPEG",
            quality=max(50, min(100, quality)),
            subsampling=0 if quality >= 92 else 1,
            optimize=True,
            **save_kwargs,
        )
    elif fmt_upper == "WEBP":
        pil_img.save(buf, format="WEBP", quality=max(50, min(100, quality)), **save_kwargs)
    else:
        pil_img.save(buf, format="PNG", optimize=True, **save_kwargs)
    return buf.getvalue()
