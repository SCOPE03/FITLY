"""Local computer-vision helpers: palette extraction and basic image checks (no external AI)."""

from __future__ import annotations

import io
import math
from typing import Any

import numpy as np
from PIL import Image, ImageOps

MAX_BYTES = 12 * 1024 * 1024


class ImageAnalysisError(ValueError):
    pass


def _rgb_to_hex(rgb: np.ndarray) -> str:
    r, g, b = (int(max(0, min(255, round(float(v))))) for v in rgb)
    return f"#{r:02x}{g:02x}{b:02x}"


def _hex_to_rgb(hex_color: str) -> np.ndarray:
    h = hex_color.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=float)


def _kmeans(pixels: np.ndarray, k: int, iterations: int = 12) -> tuple[np.ndarray, np.ndarray]:
    """Deterministic k-means: seed with the mean, then farthest-point sampling."""
    k = min(k, len(pixels))
    centers = [pixels.mean(axis=0)]
    while len(centers) < k:
        dists = np.min(
            np.stack([np.sum((pixels - c) ** 2, axis=1) for c in centers], axis=0), axis=0
        )
        centers.append(pixels[int(np.argmax(dists))])
    centers_arr = np.stack(centers, axis=0)
    assign = np.zeros(len(pixels), dtype=int)
    for _ in range(iterations):
        dists = np.stack(
            [np.sum((pixels - c) ** 2, axis=1) for c in centers_arr], axis=0
        )
        new_assign = np.argmin(dists, axis=0)
        if np.array_equal(new_assign, assign):
            break
        assign = new_assign
        for ci in range(len(centers_arr)):
            members = pixels[assign == ci]
            if len(members) > 0:
                centers_arr[ci] = members.mean(axis=0)
    counts = np.bincount(assign, minlength=len(centers_arr)).astype(float)
    return centers_arr, counts / counts.sum()


def palette_from_image(img: Image.Image) -> dict[str, Any]:
    img = ImageOps.exif_transpose(img).convert("RGB")
    width, height = img.size
    thumb = img.resize((64, 64), Image.Resampling.LANCZOS)
    arr = np.asarray(thumb, dtype=float).reshape(-1, 3)

    # Backdrop estimate from 8 edge samples. Uniform backdrops are excluded from the palette.
    small = np.asarray(img.resize((16, 16), Image.Resampling.BILINEAR), dtype=float)
    edge = np.concatenate([small[0, :, :], small[-1, :, :], small[:, 0, :], small[:, -1, :]], axis=0)
    bg = edge.mean(axis=0)
    spread = float(np.max(np.abs(edge - bg)))
    uniform_bg = spread < 26.0
    if uniform_bg:
        dist = np.sqrt(np.sum((arr - bg) ** 2, axis=1))
        filtered = arr[dist > 46.0]
    else:
        filtered = arr
    sample = filtered if len(filtered) >= 40 else arr

    centers, shares = _kmeans(sample, 5)
    entries = [
        {"hex": _rgb_to_hex(centers[i]), "share": round(float(shares[i]), 3)}
        for i in range(len(centers))
    ]
    entries.sort(key=lambda e: e["share"], reverse=True)

    # Merge near-identical clusters (simple RGB distance).
    merged: list[dict[str, Any]] = []
    for e in entries:
        rgb = _hex_to_rgb(e["hex"])
        near = None
        for m in merged:
            if float(np.linalg.norm(rgb - _hex_to_rgb(m["hex"]))) < 24.0:
                near = m
                break
        if near is not None:
            near["share"] = round(near["share"] + e["share"], 3)
        else:
            merged.append(dict(e))
    merged = [m for m in merged if m["share"] >= 0.04][:5]
    return {
        "palette": merged,
        "background_hex": _rgb_to_hex(bg),
        "uniform_background": bool(uniform_bg),
        "width": width,
        "height": height,
    }


def analyze_locally(data: bytes) -> dict[str, Any]:
    if not data:
        raise ImageAnalysisError("The image is empty.")
    if len(data) > MAX_BYTES:
        raise ImageAnalysisError("The image is larger than 12 MB.")
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
    except Exception as exc:  # noqa: BLE001
        raise ImageAnalysisError("The file could not be read as an image.") from exc
    if img.width < 80 or img.height < 80:
        raise ImageAnalysisError("The image is too small. Use at least 80 x 80 pixels.")
    result = palette_from_image(img)
    # Contrast hint useful for pattern checks (std of luminance).
    gray = np.asarray(img.convert("L").resize((48, 48)), dtype=float)
    result["luminance_std"] = round(float(gray.std()), 1)
    return result


def fit_prompt_image(data: bytes, max_side: int = 768) -> tuple[bytes, str]:
    """Re-encodes an image as a compact JPEG for model input (strips metadata)."""
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    img.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=86, optimize=True)
    return buf.getvalue(), "image/jpeg"


def sanitize_share(value: float) -> float:
    if math.isnan(value) or math.isinf(value):
        return 0.0
    return float(value)
