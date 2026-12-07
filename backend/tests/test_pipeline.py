"""Tests for REVIVE backend boundary detection, preservation pipeline, and API routes."""

import io
import numpy as np
import cv2
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.schemas import ProcessingSettings
from app.services.image_analysis import analyze_photograph
from app.services.image_enhancement import run_preservation_pipeline
from app.services.quality_audit import run_quality_audit


def _make_tilted_print_on_table(width: int = 800, height: int = 600) -> bytes:
    """Create a realistic synthetic image of a tilted vintage print on a dark wooden table."""
    # Warm wooden background
    canvas = np.full((height, width, 3), (48, 64, 86), dtype=np.uint8)
    rng = np.random.default_rng(42)
    wood_grain = rng.normal(0, 6, (height, width, 1)).astype(np.int16)
    canvas = np.clip(canvas.astype(np.int16) + wood_grain, 0, 255).astype(np.uint8)

    # Interior vintage print (warm ivory + sky + silhouette/portrait shapes)
    pw, ph = 420, 300
    print_img = np.zeros((ph, pw, 3), dtype=np.uint8)
    # Warm cream sky gradient
    for y in range(ph):
        t = y / ph
        print_img[y, :] = (
            int(175 - 40 * t),
            int(205 - 35 * t),
            int(228 - 25 * t),
        )
    # Add foreground hills & house shapes with natural texture
    cv2.rectangle(print_img, (40, 120), (190, 260), (88, 108, 138), -1)
    cv2.circle(print_img, (300, 140), 42, (112, 136, 172), -1)
    # Subtle glossy glare spot on top-right of print
    overlay = print_img.copy()
    cv2.circle(overlay, (350, 55), 34, (250, 250, 250), -1)
    cv2.GaussianBlur(overlay, (35, 35), 0, dst=overlay)
    print_img = cv2.addWeighted(print_img, 0.72, overlay, 0.28, 0)

    # Thin cream border around print
    bordered = cv2.copyMakeBorder(
        print_img, 10, 10, 10, 10, cv2.BORDER_CONSTANT, value=(238, 232, 220)
    )
    bh, bw = bordered.shape[:2]

    # Tilt the print onto the wooden table via perspective transform
    src = np.array([[0, 0], [bw, 0], [bw, bh], [0, bh]], dtype=np.float32)
    dst = np.array(
        [[180, 120], [625, 145], [600, 470], [155, 445]], dtype=np.float32
    )
    m = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(bordered, m, (width, height))
    mask = np.zeros((height, width), dtype=np.uint8)
    cv2.fillConvexPoly(mask, dst.astype(np.int32), 255)
    mask3 = (mask > 0)[:, :, None]
    combined = np.where(mask3, warped, canvas)

    ok, enc = cv2.imencode(".jpg", combined, [cv2.IMWRITE_JPEG_QUALITY, 94])
    assert ok
    return enc.tobytes()


def _make_bw_print() -> bytes:
    """Create a grayscale vintage photograph."""
    img = np.zeros((400, 520), dtype=np.uint8)
    for y in range(400):
        img[y, :] = int(60 + (y / 400.0) * 140)
    cv2.circle(img, (260, 180), 65, 210, -1)
    cv2.rectangle(img, (100, 240), (420, 360), 90, -1)
    bgr = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    ok, enc = cv2.imencode(".png", bgr)
    assert ok
    return enc.tobytes()


def test_boundary_detection_and_preservation_pipeline():
    raw = _make_tilted_print_on_table()
    arr = np.frombuffer(raw, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    assert bgr is not None

    analysis, defaults = analyze_photograph(bgr)
    assert analysis.boundary_detection.detected is True
    assert analysis.boundary_detection.tilt_degrees > 1.5
    assert 0.2 < analysis.boundary_detection.photo_area_ratio < 0.7

    # Run Gentle mode
    settings = defaults.model_copy(update={"mode": "gentle", "clarity": 30, "denoising": 20})
    out = run_preservation_pipeline(bgr, settings)
    audit, report = run_quality_audit(out, settings)

    assert audit.aspect_ratio_preserved is True
    assert audit.ssim >= 0.80
    assert audit.mean_delta_e < 8.0
    assert report.generative_reconstruction == "Not used"
    assert report.boundaries_status == "Corrected & isolated"


def test_monochrome_stays_monochrome():
    raw = _make_bw_print()
    arr = np.frombuffer(raw, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    analysis, defaults = analyze_photograph(bgr)
    assert analysis.is_monochrome is True

    settings = defaults.model_copy(update={"mode": "advanced", "clarity": 50, "sharpening": 40})
    out = run_preservation_pipeline(bgr, settings)
    # Check chroma channels stay neutral (R == G == B within 2 levels)
    b, g, r = cv2.split(out.processed_bgr)
    max_chroma_diff = max(
        int(np.max(np.abs(r.astype(np.int16) - g.astype(np.int16)))),
        int(np.max(np.abs(g.astype(np.int16) - b.astype(np.int16)))),
    )
    assert max_chroma_diff <= 2


def test_api_end_to_end():
    raw = _make_tilted_print_on_table()
    with TestClient(app) as client:
        # 1. Health
        res = client.get("/api/health")
        assert res.status_code == 200

        # 2. Scan analyze & detect-boundaries
        res = client.post(
            "/api/scan/analyze",
            files={"file": ("frame.jpg", raw, "image/jpeg")},
        )
        assert res.status_code == 200
        assert res.json()["boundary_detected"] is True

        res = client.post(
            "/api/scan/detect-boundaries",
            files={"file": ("frame.jpg", raw, "image/jpeg")},
        )
        assert res.status_code == 200
        assert len(res.json()["corners"]) == 4

        # 3. Upload
        up = client.post(
            "/api/photo/upload",
            files={"file": ("family_table.jpg", raw, "image/jpeg")},
        )
        assert up.status_code == 200
        up_data = up.json()
        photo_id = up_data["photo_id"]

        # 4. Process
        proc = client.post(
            "/api/photo/process",
            json={"photo_id": photo_id, "settings": up_data["default_settings"]},
        )
        assert proc.status_code == 200
        proc_data = proc.json()
        assert proc_data["preservation_report"]["generative_reconstruction"] == "Not used"

        # 5. Export JPEG & PNG
        exp = client.get(f"/api/photo/{photo_id}/export?format=jpeg&quality=95")
        assert exp.status_code == 200
        assert exp.headers["content-type"] == "image/jpeg"

        # 6. Memories & Albums
        albums = client.get("/api/albums").json()
        assert len(albums) >= 6
        mem = client.post(
            "/api/memories",
            json={
                "photo_id": photo_id,
                "title": "Summer Afternoon",
                "caption": "Garden snapshot",
                "date_label": "1994",
                "occasion": "Family",
                "album_id": albums[0]["id"],
            },
        )
        assert mem.status_code == 200
        mem_id = mem.json()["id"]
        assert len(client.get("/api/memories?q=Summer").json()) >= 1

        # 7. Cleanup delete
        assert client.delete(f"/api/memories/{mem_id}").status_code == 200
        assert client.delete(f"/api/photo/{photo_id}").status_code == 200
