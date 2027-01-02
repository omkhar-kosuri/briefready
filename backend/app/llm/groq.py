"""Talks to an open model on Groq with Groq's official library."""

import logging

import groq
from pydantic import ValidationError

from .base import TIMEOUT_SECONDS, AIError, Extractor, LimitReached, Shape, TryAgain

# The free plan allows 8,000 tokens a minute for question and answer together.
MAX_TOKENS = 4_096

log = logging.getLogger("uvicorn.error")


class GroqExtractor(Extractor):
    name = "Groq"

    def __init__(self, api_key: str, model: str, http_client=None):
        self.model = model
        # We count our own tries, as in the Claude adapter.
        self.client = groq.Groq(
            api_key=api_key, timeout=TIMEOUT_SECONDS, max_retries=0, http_client=http_client
        )

    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        # "strict" makes the model follow our schema exactly.
        schema = {"name": "answer", "strict": True, "schema": shape.model_json_schema()}
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                max_completion_tokens=MAX_TOKENS,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": message},
                ],
                reasoning_effort="low",
                response_format={"type": "json_schema", "json_schema": schema},
            )
        except groq.APITimeoutError:
            log.warning("AI problem: timeout")
            raise TryAgain("AI did not answer in time.") from None
        except groq.APIConnectionError:
            log.warning("AI problem: no connection")
            raise TryAgain("AI could not be reached.") from None
        except groq.APIStatusError as error:
            raise self.explain(error) from None

        choice = response.choices[0]
        if choice.finish_reason != "stop":
            # A second try would be just as long, and would use up the free limit.
            log.warning("AI problem: stopped with %s", choice.finish_reason)
            raise AIError("AI could not finish its answer.")
        try:
            return shape.model_validate_json(choice.message.content or "")
        except ValidationError:
            log.warning("AI problem: the answer did not fit the schema")
            raise TryAgain("AI gave an answer we could not use.") from None

    def explain(self, error: groq.APIStatusError) -> Exception:
        status = error.status_code
        log.warning("AI problem: status %s", status)
        if status == 429:
            return LimitReached("AI has reached a limit at Groq. (Groq: HTTP 429)")
        if status == 413:
            return AIError("This text is too long for our AI plan.")
        if status in (401, 403):
            return AIError(f"AI is off, because Groq refused our key. (Groq: HTTP {status})")
        if status >= 500:
            return TryAgain("AI has a problem right now.")
        if status == 400 and "json_validate_failed" in str(error.body):
            return TryAgain("AI gave an answer we could not use.")
        # For example a wrong key or model name. Trying again cannot help.
        return AIError("AI is not set up correctly on our side.")
