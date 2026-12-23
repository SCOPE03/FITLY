"""FiTLY AI service (FastAPI).

- Local CV colour analysis always works (no key needed).
- Gemini powers clothing recognition, the conversational stylist and virtual try-on when
  GEMINI_API_KEY is set. Providers are isolated in gemini.py so they can be swapped.
"""

from __future__ import annotations

import logging
import os

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.responses import JSONResponse

import cv
import gemini

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("fitly.ai")

app = FastAPI(title="FiTLY AI service", version="1.0.0")

MAX_ANALYZE_BYTES = 12 * 1024 * 1024


def error(status: int, message: str, code: str = "ai_error") -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": message, "code": code})


@app.get("/health")
async def health() -> dict:
    return {
        "status": "ok",
        "service": "fitly-ai",
        "provider": "gemini" if gemini.is_configured() else "none",
        "ai_configured": gemini.is_configured(),
        "models": {
            "vision": gemini.VISION_MODEL,
            "chat": gemini.CHAT_MODEL,
            "image": gemini.IMAGE_MODEL,
        },
    }


@app.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    category_hint: str = Form(""),
    use_ai: str = Form("1"),
) -> JSONResponse:
    data = await file.read()
    if len(data) > MAX_ANALYZE_BYTES:
        return error(413, "The image is larger than 12 MB.", "too_large")
    try:
        local = cv.analyze_locally(data)
    except cv.ImageAnalysisError as exc:
        return error(422, str(exc), "bad_image")

    result = None
    usage = None
    notice = None
    if not gemini.is_configured():
        notice = "GEMINI_API_KEY is not configured on the AI service; used local colour analysis."
        log.info("analyze: local only (Gemini not configured)")
    elif use_ai != "1":
        notice = "Daily AI analysis limit reached; used local colour analysis."
    else:
        try:
            mime = file.content_type or "image/jpeg"
            image_bytes, mime = cv.fit_prompt_image(data)
            result, usage = await gemini.analyze_clothing(image_bytes, mime, category_hint)
            log.info("analyze: gemini ok model=%s", usage.get("model"))
        except gemini.GeminiError as exc:
            notice = f"Gemini vision was unavailable ({exc}); used local colour analysis."
            log.warning("analyze: gemini failed: %s", exc)

    return JSONResponse(
        content={
            "provider": "gemini" if result else "local_cv",
            "ai": bool(result),
            "ai_configured": gemini.is_configured(),
            "result": result,
            "local": local,
            "usage": usage,
            "notice": notice,
        }
    )


@app.post("/stylist")
async def stylist(payload: dict) -> JSONResponse:
    if not gemini.is_configured():
        return error(503, "GEMINI_API_KEY is not configured on the AI service.", "ai_not_configured")
    message = (payload.get("message") or "").strip()
    if not message:
        return error(400, "The message is empty.", "bad_request")
    try:
        result, usage = await gemini.stylist_chat(payload)
    except gemini.GeminiError as exc:
        log.warning("stylist failed: %s", exc)
        return error(exc.status, str(exc), "gemini_failed")
    return JSONResponse(content={**result, "usage": usage, "model": usage.get("model")})


@app.post("/tryon")
async def tryon(payload: dict) -> JSONResponse:
    if not gemini.is_configured():
        return error(503, "GEMINI_API_KEY is not configured on the AI service.", "ai_not_configured")
    images = payload.get("images") or []
    if not images:
        return error(400, "Select an outfit with clothing images first.", "bad_request")
    try:
        result, usage = await gemini.generate_tryon(payload)
    except gemini.GeminiError as exc:
        log.warning("tryon failed: %s", exc)
        return error(exc.status, str(exc), "gemini_failed")
    return JSONResponse(content={**result, "usage": usage})


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port)
