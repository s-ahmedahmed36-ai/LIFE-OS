"""The one seam between the assistant and a language model.

The assistant answers from the user's own grounded snapshot - the numbers the
application already computed - and never invents a figure. Two paths produce
that answer:

* a real model, when `GEMINI_API_KEY` is set in the server environment. The
  question and the snapshot are sent to Google's Gemini API and the model is
  told, in the system instruction, that it may only use the numbers in the
  snapshot;
* the template engine in `app/ai/assistant.py`, which matches the question to
  one of seven intents and writes the reply from those same numbers.

The template path is also the fallback: with no key, a network error, a quota
error, an empty reply, or any other failure, the user still gets a grounded
answer instead of an error page. Nothing about the key ever reaches the
browser: it is read here, on the server, from the environment.

The contract is unchanged from before the model existed:

    reply        the words shown to the user
    used         short labels for the numbers the answer was built from
    suggestions  follow-up questions offered as chips
    intent       optional; the template path reports which intent it matched
"""
from __future__ import annotations

import json
import logging

from app.ai.assistant import answer as template_answer
from app.config import settings

log = logging.getLogger(__name__)

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

SYSTEM_INSTRUCTION = """You are the assistant inside LIFE OS, a personal life-management app.

Rules:
- Answer only from the snapshot of the user's own data given to you. It is the
  only source of numbers, dates and names you may use.
- Never invent a figure, a date, a task, an appointment or a transaction. If the
  snapshot does not contain what the question needs, say so in one sentence and
  name what is missing.
- Be brief and concrete: at most 90 words, plain prose, no headings, no tables.
  A short list is fine when the answer is a list.
- Do not mention that you are a model, and do not offer to do things the app
  cannot do.
- Reply in {language}."""


def _language_name(lang: str | None) -> str:
    return "Arabic" if (lang or "").strip().lower().startswith("ar") else "English"


def _gemini_reply(question: str, snapshot: dict, lang: str | None) -> dict:
    """One call to Gemini. Raises on any problem; the caller falls back."""
    # Imported here, not at module level: a missing optional dependency must
    # never stop the application from starting.
    import httpx

    key = settings.gemini_api_key.strip()
    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION.format(language=_language_name(lang))}]},
        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            f"Question: {question}\n\n"
                            f"Snapshot of the user's data (JSON):\n"
                            f"{json.dumps(snapshot, ensure_ascii=False, default=str)}"
                        )
                    }
                ],
            }
        ],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 500},
    }
    with httpx.Client(timeout=25) as client:
        response = client.post(
            GEMINI_URL.format(model=settings.gemini_model.strip() or "gemini-2.5-flash"),
            headers={"x-goog-api-key": key, "Content-Type": "application/json"},
            json=payload,
        )
        response.raise_for_status()
        data = response.json()

    candidates = data.get("candidates") or []
    parts = (candidates[0].get("content") or {}).get("parts") if candidates else None
    text = "".join(part.get("text", "") for part in (parts or [])).strip()
    if not text:
        raise ValueError("Gemini returned an empty answer")

    template = template_answer(question, snapshot, lang)
    return {
        "reply": text,
        # The labels still come from the snapshot, so the chips under the answer
        # name the same numbers the model was given.
        "used": template["used"],
        "suggestions": template["suggestions"],
        "intent": "model",
    }


def generate_reply(question: str, snapshot: dict, lang: str | None = None) -> dict:
    """Answer one question from the user's grounded snapshot.

    A configured key means the model answers; anything going wrong means the
    template answers. The user never sees which one it was.
    """
    if settings.gemini_api_key.strip():
        try:
            return _gemini_reply(question, snapshot, lang)
        except Exception as exc:  # noqa: BLE001 - every failure must fall back
            log.warning("Gemini call failed, answering from the template instead: %s", exc)
    return template_answer(question, snapshot, lang)
