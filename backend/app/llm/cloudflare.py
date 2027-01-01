"""Talks to an open model on Cloudflare Workers AI with plain web requests."""

import json
import logging

import httpx2
from pydantic import ValidationError

from .base import TIMEOUT_SECONDS, AIError, Extractor, LimitReached, Shape, TryAgain

MAX_TOKENS = 8_192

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
            raise self.explain(response.status_code)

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

    def explain(self, status: int) -> Exception:
        log.warning("AI problem: status %s", status)
        if status == 429:
            return LimitReached("AI is busy, or its free limit for today is used up.")
        if status == 408 or status >= 500:
            return TryAgain("AI has a problem right now.")
        # For example a wrong key, account or model name. Trying again cannot help.
        return AIError("AI is not set up correctly on our side.")
