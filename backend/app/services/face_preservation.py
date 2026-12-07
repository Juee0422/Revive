"""Facial identity protection system — strictly for safeguarding facial regions from over-processing."""

from dataclasses import dataclass
from typing import List, Tuple

import cv2
import numpy as np

from app.models.schemas import FaceRegionInfo

_FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)
_ALT_FACE_CASCADE = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_alt2.xml"
)


@dataclass
class FaceDetectionOutput:
    """Detected face bounding boxes and a smooth protection mask [0..1]."""

    regions: List[FaceRegionInfo]
    protection_mask: np.ndarray  # float32 HxW in [0, 1] where 1.0 = full face protection
    detail_warning: str | None


def _iou(a: Tuple[int, int, int, int], b: Tuple[int, int, int, int]) -> float:
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    x1 = max(ax, bx)
    y1 = max(ay, by)
    x2 = min(ax + aw, bx + bw)
    y2 = min(ay + ah, by + bh)
    if x2 <= x1 or y2 <= y1:
        return 0.0
    inter = float((x2 - x1) * (y2 - y1))
    union = float(aw * ah + bw * bh - inter)
    return inter / max(1.0, union)


def detect_faces_for_protection(bgr: np.ndarray) -> FaceDetectionOutput:
    """Detect face regions solely to build protection masks and audit safeguards.

    Never used to reshape, beautify, or reconstruct faces.
    """
    h, w = bgr.shape[:2]
    scale = min(1.0, 900.0 / max(w, h))
    small_w = max(64, int(round(w * scale)))
    small_h = max(64, int(round(h * scale)))
    small_gray = cv2.cvtColor(
        cv2.resize(bgr, (small_w, small_h), interpolation=cv2.INTER_AREA),
        cv2.COLOR_BGR2GRAY,
    )
    small_gray = cv2.equalizeHist(small_gray)

    min_face = max(24, int(min(small_w, small_h) * 0.05))
    boxes_a = _FACE_CASCADE.detectMultiScale(
        small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(min_face, min_face)
    )
    boxes_b = _ALT_FACE_CASCADE.detectMultiScale(
        small_gray, scaleFactor=1.12, minNeighbors=5, minSize=(min_face, min_face)
    )

    merged: list[Tuple[int, int, int, int]] = []
    for box_set in (boxes_a, boxes_b):
        if len(box_set) == 0:
            continue
        for x, y, bw, bh in box_set:
            rect = (int(x), int(y), int(bw), int(bh))
            if not any(_iou(rect, existing) > 0.35 for existing in merged):
                merged.append(rect)

    full_gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    protection_mask = np.zeros((h, w), dtype=np.float32)
    regions: List[FaceRegionInfo] = []
    any_low_detail = False

    for sx, sy, sbw, sbh in merged:
        fx = int(round(sx / scale))
        fy = int(round(sy / scale))
        fw = int(round(sbw / scale))
        fh = int(round(sbh / scale))

        # Clamp
        fx = max(0, min(w - 1, fx))
        fy = max(0, min(h - 1, fy))
        fw = max(8, min(w - fx, fw))
        fh = max(8, min(h - fy, fh))

        roi = full_gray[fy : fy + fh, fx : fx + fw]
        lap_var = float(cv2.Laplacian(roi, cv2.CV_64F).var()) if roi.size > 0 else 0.0
        is_low_detail = (fw < 72 or fh < 72) or (lap_var < 55.0)
        if is_low_detail:
            any_low_detail = True

        regions.append(
            FaceRegionInfo(
                x=round(fx / w, 4),
                y=round(fy / h, 4),
                width=round(fw / w, 4),
                height=round(fh / h, 4),
                sharpness=round(lap_var, 1),
                is_low_detail=is_low_detail,
            )
        )

        # Draw an elliptical feathered protection region slightly expanded around the face
        cx = fx + fw // 2
        cy = fy + fh // 2
        ax = max(4, int(fw * 0.65))
        ay = max(4, int(fh * 0.72))
        cv2.ellipse(protection_mask, (cx, cy), (ax, ay), 0, 0, 360, 1.0, -1)

    if len(regions) > 0:
        k = max(15, (min(w, h) // 25) | 1)
        protection_mask = cv2.GaussianBlur(protection_mask, (k, k), 0)
        protection_mask = np.clip(protection_mask, 0.0, 1.0)

    warning = None
    if any_low_detail:
        warning = (
            "Some facial details are limited by the original photograph. "
            "We've preserved the available details rather than generating new ones."
        )

    return FaceDetectionOutput(
        regions=regions,
        protection_mask=protection_mask,
        detail_warning=warning,
    )
