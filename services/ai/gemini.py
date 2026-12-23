"""Gemini REST client. Only used when GEMINI_API_KEY is set. No secrets are ever logged."""

from __future__ import annotations

import base64
import json
import os
from typing import Any

import httpx

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
VISION_MODEL = os.getenv("GEMINI_VISION_MODEL", "gemini-2.5-flash")
CHAT_MODEL = os.getenv("GEMINI_CHAT_MODEL", "gemini-2.5-flash")
IMAGE_MODEL = os.getenv("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")

# Approximate public list prices in USD per 1M tokens. Estimates only, for usage tracking.
PRICES = {
    "gemini-2.5-flash": (0.30, 2.50),
    "gemini-2.5-flash-lite": (0.10, 0.40),
    "gemini-2.5-pro": (1.25, 10.00),
    "gemini-2.5-flash-image": (0.30, 2.50),
}
IMAGE_OUTPUT_COST = 0.039  # approximate cost of one generated image


class GeminiError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def api_key() -> str:
    return os.getenv("GEMINI_API_KEY", "").strip()


def is_configured() -> bool:
    return bool(api_key())


def _estimate_cost(model: str, input_tokens: int, output_tokens: int) -> float:
    price_in, price_out = PRICES.get(model, (0.30, 2.50))
    return round(input_tokens / 1_000_000 * price_in + output_tokens / 1_000_000 * price_out, 6)


async def _generate(model: str, parts: list[dict[str, Any]], generation_config: dict[str, Any], timeout: float) -> dict[str, Any]:
    key = api_key()
    if not key:
        raise GeminiError("GEMINI_API_KEY is not configured on the AI service.", 503)
    url = f"{API_BASE}/models/{model}:generateContent"
    body = {"contents": [{"role": "user", "parts": parts}], "generationConfig": generation_config}
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(url, headers={"x-goog-api-key": key, "Content-Type": "application/json"}, json=body)
    except httpx.TimeoutException as exc:
        raise GeminiError("Gemini timed out.", 504) from exc
    except httpx.HTTPError as exc:
        raise GeminiError("Could not reach Gemini.", 502) from exc
    if res.status_code == 429:
        raise GeminiError("Gemini rate limit reached (quota). Try again later.", 429)
    if res.status_code >= 400:
        detail = ""
        try:
            detail = res.json().get("error", {}).get("status", "")
        except Exception:  # noqa: BLE001
            pass
        raise GeminiError(f"Gemini rejected the request ({res.status_code} {detail}).", 502)
    return res.json()


def _usage(data: dict[str, Any], model: str, image_generated: bool = False) -> dict[str, Any]:
    meta = data.get("usageMetadata") or {}
    in_tok = int(meta.get("promptTokenCount") or 0)
    out_tok = int(meta.get("candidatesTokenCount") or 0)
    cost = _estimate_cost(model, in_tok, out_tok)
    if image_generated:
        cost = round(cost + IMAGE_OUTPUT_COST, 6)
    return {"model": model, "input_tokens": in_tok, "output_tokens": out_tok, "cost_usd": cost}


def _first_text(data: dict[str, Any]) -> str:
    candidates = data.get("candidates") or []
    if not candidates:
        raise GeminiError("Gemini returned no answer (the prompt may have been blocked).", 502)
    parts = candidates[0].get("content", {}).get("parts") or []
    return "".join(p.get("text", "") for p in parts if "text" in p).strip()


COLOR_NAMES = [
    "black", "charcoal", "grey", "light grey", "white", "cream", "beige", "tan", "camel", "brown",
    "dark brown", "burgundy", "red", "coral", "orange", "mustard", "yellow", "olive", "green",
    "emerald", "teal", "light blue", "blue", "navy", "purple", "lavender", "pink", "hot pink",
]
STYLE_IDS = ["streetwear", "casual", "smart-casual", "formal", "minimalist", "old-money", "sporty", "business-casual", "vintage", "modern"]
SEASONS = ["spring", "summer", "autumn", "winter"]
CATEGORIES = ["tshirt", "shirt", "hoodie", "sweater", "jacket", "coat", "pants", "jeans", "shorts", "shoes", "sneakers", "boots", "accessory", "other"]
PATTERNS = ["solid", "striped", "plaid", "check", "graphic", "floral", "polka dot", "camo", "tie-dye", "animal print", "colour block", "textured", "other"]
MATERIALS = ["cotton", "linen", "denim", "wool", "leather", "suede", "nylon", "polyester", "fleece", "knit", "canvas", "silk", "other", "unknown"]
FITS = ["slim", "regular", "relaxed", "oversized"]

ANALYZE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "category": {"type": "STRING"},
        "name": {"type": "STRING"},
        "color_name": {"type": "STRING"},
        "color_hex": {"type": "STRING"},
        "secondary_colors": {"type": "ARRAY", "items": {"type": "STRING"}},
        "pattern": {"type": "STRING"},
        "material": {"type": "STRING"},
        "styles": {"type": "ARRAY", "items": {"type": "STRING"}},
        "seasons": {"type": "ARRAY", "items": {"type": "STRING"}},
        "warmth": {"type": "INTEGER"},
        "formality": {"type": "NUMBER"},
        "fit": {"type": "STRING"},
        "description": {"type": "STRING"},
        "matching_tips": {"type": "STRING"},
        "confidence": {"type": "NUMBER"},
    },
    "required": ["category", "name", "color_name", "color_hex", "pattern", "styles", "seasons", "warmth", "formality", "fit", "description", "confidence"],
}

ANALYZE_PROMPT = f"""You are FiTLY's clothing recognition engine. Analyse the garment in the image and return JSON that matches the schema.

Rules:
- category: one value from {CATEGORIES}. Pick the single best fit. If several garments appear, classify the most prominent one.
- name: a short product-like name, 2-6 words, e.g. "Black oversized cotton T-shirt". Do not invent brands.
- color_name: the single main colour, one value from {COLOR_NAMES}. Use the nearest match.
- color_hex: the main colour as a 6-digit hex.
- secondary_colors: up to 3 other visible colours using names from the same list.
- pattern: one value from {PATTERNS}.
- material: only when visually recognisable, one value from {MATERIALS}; otherwise "unknown".
- styles: 1-3 values from {STYLE_IDS} that describe how the piece is normally worn.
- seasons: 1-4 values from {SEASONS}.
- warmth: integer 1-5 (1 = very light fabric for hot weather, 5 = very warm for winter).
- formality: number 1-5 (1 = gym/very casual, 3 = smart casual, 4 = business, 5 = black tie).
- fit: one value from {FITS}.
- description: one factual sentence about the garment.
- matching_tips: one short styling tip for this piece.
- confidence: 0-1 how sure you are about category and colour.
"""


async def analyze_clothing(image_bytes: bytes, mime_type: str, category_hint: str = "") -> tuple[dict[str, Any], dict[str, Any]]:
    prompt = ANALYZE_PROMPT
    if category_hint:
        prompt += f"\nUser hint (may be wrong, treat as a hint only): category_hint={category_hint}."
    parts = [
        {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(image_bytes).decode("ascii")}},
        {"text": prompt},
    ]
    config = {"temperature": 0.2, "responseMimeType": "application/json", "responseSchema": ANALYZE_SCHEMA}
    data = await _generate(VISION_MODEL, parts, config, timeout=30.0)
    text = _first_text(data)
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise GeminiError("Gemini returned an unreadable analysis.", 502) from exc
    return parsed, _usage(data, VISION_MODEL)


STYLIST_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "reply": {"type": "STRING"},
        "outfits": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "name": {"type": "STRING"},
                    "item_ids": {"type": "ARRAY", "items": {"type": "STRING"}},
                    "reason": {"type": "STRING"},
                },
                "required": ["name", "item_ids", "reason"],
            },
        },
    },
    "required": ["reply", "outfits"],
}


async def stylist_chat(payload: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    wardrobe = payload.get("wardrobe") or []
    preferences = payload.get("preferences") or {}
    weather = payload.get("weather")
    recent = payload.get("recent_outfits") or []
    drafts = payload.get("draft_outfits") or []
    message = payload.get("message") or ""
    count = max(1, min(8, int(payload.get("requested_count") or 3)))

    system = (
        "You are FiTLY, a precise personal fashion stylist. You MUST build outfits only from the user's real wardrobe. "
        "Never invent, imagine or describe clothes that are not in the wardrobe list. Never put an id in item_ids unless it appears in the wardrobe. "
        "An outfit normally needs a top (tshirt/shirt/hoodie/sweater), a bottom (pants/jeans/shorts) and shoes (shoes/sneakers/boots); "
        "add a jacket/coat when the weather is cool, rainy or below 21°C, and at most one accessory. "
        "Respect the weather, occasion, requested style, preferred/avoided colours and previous feedback. If the wardrobe lacks something the user asks for "
        "(for example a specific jacket or formal wear), say so plainly and never pretend they own it; you may suggest what to add, marked as a shopping idea. "
        "For each outfit give a short reason that mentions real colours, style and weather. Keep reply under 130 words, warm and direct, no markdown headings. "
        "Return JSON only, matching the schema."
    )
    user = {
        "message": message,
        "wardrobe": wardrobe,
        "preferences": preferences,
        "weather": weather,
        "recent_outfits": recent,
        "requested_count": count,
        "rule_engine_draft_outfits_for_reference": drafts,
    }
    parts = [{"text": system + "\n\nContext JSON:\n" + json.dumps(user, ensure_ascii=False)}]
    config = {"temperature": 0.35, "responseMimeType": "application/json", "responseSchema": STYLIST_SCHEMA}
    data = await _generate(CHAT_MODEL, parts, config, timeout=30.0)
    text = _first_text(data)
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise GeminiError("Gemini returned an unreadable stylist answer.", 502) from exc
    if not isinstance(parsed.get("outfits"), list):
        parsed["outfits"] = []
    if not isinstance(parsed.get("reply"), str):
        parsed["reply"] = ""
    return parsed, _usage(data, CHAT_MODEL)


async def generate_tryon(payload: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    images = payload.get("images") or []
    preset = payload.get("preset") or {}
    instruction = payload.get("prompt") or ""
    parts: list[dict[str, Any]] = [{"text": instruction}]
    for img in images[:5]:
        mime = img.get("mime") or "image/webp"
        parts.append({"text": f"Garment: {img.get('label') or 'clothing item'}"})
        parts.append({"inline_data": {"mime_type": mime, "data": img.get("base64", "")}})
    parts.append({"text": f"Model preset: gender={preset.get('gender')}, body={preset.get('body')}, pose={preset.get('pose')}, background={preset.get('background')}."})
    config = {"responseModalities": ["TEXT", "IMAGE"]}
    data = await _generate(IMAGE_MODEL, parts, config, timeout=100.0)
    candidates = data.get("candidates") or []
    for cand in candidates:
        for part in cand.get("content", {}).get("parts") or []:
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                mime = inline.get("mimeType") or inline.get("mime_type") or "image/png"
                usage = _usage(data, IMAGE_MODEL, image_generated=True)
                return {"image_base64": inline["data"], "mime_type": mime, "provider": "gemini", "model": IMAGE_MODEL}, usage
    text = _first_text(data) if candidates else ""
    raise GeminiError(
        "The image model returned no picture" + (f" ({text[:160]})" if text else "") + ". Try again or adjust the outfit.",
        502,
    )
