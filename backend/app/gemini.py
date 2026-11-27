"""Google Gemini REST call (sirf tab jab GEMINI_API_KEY set ho).

Key header me jaati hai (URL me nahi), taaki logs me kabhi na dikhe.
Koi bhi error aaye to None return karo -> caller rule-based fallback use karega.
"""
import json
import os

import httpx

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


def gemini_enabled() -> bool:
    return bool(os.getenv("GEMINI_API_KEY", "").strip())


def gemini_json(prompt: str, timeout: float = 8.0) -> dict | None:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0},
    }
    try:
        r = httpx.post(url, json=body, headers={"x-goog-api-key": key}, timeout=timeout)
        r.raise_for_status()
        text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
        data = json.loads(text)
        return data if isinstance(data, dict) else None
    except Exception as e:  # network / quota / bad JSON -> fallback
        print(f"[gemini] fallback use ho raha hai ({type(e).__name__})")
        return None
