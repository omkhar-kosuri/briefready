"""Talks to an open model on Cloudflare Workers AI with plain web requests."""

import json
import logging
import re

import httpx2
from pydantic import ValidationError

from .base import TIMEOUT_SECONDS, AIError, Extractor, LimitReached, Shape, TryAgain

MAX_TOKENS = 8_192

# From developers.cloudflare.com/workers-ai/platform/errors, checked on 2027-01-02.
DAILY_LIMIT = "AI is off for now, because Cloudflare says our free daily limit is used up."
REASONS = {
    3036: DAILY_LIMIT,
    4006: DAILY_LIMIT,  # not in that list: seen live on 2027-01-02, and many users report it with this meaning
    3040: "Cloudflare has no room for this AI model right now.",
    5035: "AI is off, because this model needs Cloudflare's paid plan.",
    5007: "AI is off, because Cloudflare does not know this model.",
}

log = logging.getLogger("uvicorn.error")


class CloudflareExtractor(Extractor):
    name = "Cloudflare Workers AI"

    def __init__(self, api_key: str, model: str, account_id: str, http_client=None):
        self.model = model
        self.url = f"https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions"
        self.headers = {"Authorization": f"Bearer {api_key}"}
        self.client = http_client or httpx2.Client()

    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        # Cloudflare does not promise to follow the schema, so the instructions repeat it
        # and we check the answer ourselves.
        schema = shape.model_json_schema()
        system = f"{system}\nAnswer only with JSON that follows this schema:\n{json.dumps(schema)}"
        body = {
            "model": self.model,
            "max_tokens": MAX_TOKENS,
            "reasoning_effort": "low",
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": message},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "answer", "strict": True, "schema": schema},
            },
        }
        try:
            response = self.client.post(
                self.url, json=body, headers=self.headers, timeout=TIMEOUT_SECONDS
            )
        except httpx2.TimeoutException:
            log.warning("AI problem: timeout")
            raise TryAgain("AI did not answer in time.") from None
        except httpx2.HTTPError:
            log.warning("AI problem: no connection")
            raise TryAgain("AI could not be reached.") from None
        if response.status_code != 200:
            raise self.explain(response.status_code, error_code(response))

        try:
            choice = response.json()["choices"][0]
            stopped, text = choice["finish_reason"], choice["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError):
            log.warning("AI problem: the answer had an unknown form")
            raise TryAgain("AI gave an answer we could not use.") from None
        if stopped == "length":
            # A second try would be just as long, and would use up the free limit.
            log.warning("AI problem: the answer was too long")
            raise AIError("AI could not finish its answer.")
        try:
            return shape.model_validate_json(text or "")
        except ValidationError:
            log.warning("AI problem: the answer did not fit the schema")
            raise TryAgain("AI gave an answer we could not use.") from None

    def explain(self, status: int, code: int | None) -> Exception:
        """Say the true reason, with Cloudflare's own numbers. Its message text is never shown or logged."""
        log.warning("AI problem: Cloudflare status %s, code %s", status, code)
        numbers = f"(Cloudflare: HTTP {status}, code {code or 'not given'})"
        if code in REASONS:
            reason = REASONS[code]
        elif status == 429:
            reason = "AI has reached a limit at Cloudflare."
        elif status in (401, 403):
            reason = "AI is off, because Cloudflare refused our access token."
        elif status == 408 or status >= 500:
            return TryAgain(f"AI has a problem right now. {numbers}")
        else:
            reason = "AI is not set up correctly on our side."
        # Trying again at once cannot help, and would use up calls.
        return (LimitReached if status == 429 else AIError)(f"{reason} {numbers}")


def error_code(response: httpx2.Response) -> int | None:
    """Cloudflare's own error number, for example 3036. Nothing else is read from the answer."""
    try:
        body = response.json()
        errors = body.get("errors") or [body.get("error") or {}]
        first = errors[0]
        code = first.get("code")
        if isinstance(code, int) or (isinstance(code, str) and code.isdecimal()):
            return int(code)
        # Some answers hold the number only at the start of the message, as in "3036: ...".
        found = re.match(r"\D{0,20}(\d{4,5})\b", str(first.get("message", "")))
        return int(found[1]) if found else None
    except (ValueError, AttributeError, IndexError, KeyError, TypeError):
        return None
