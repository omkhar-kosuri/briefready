"""Talks to Claude with Anthropic's official library."""

import logging

import anthropic
from pydantic import ValidationError

from .base import TIMEOUT_SECONDS, AIError, Extractor, LimitReached, Shape, TryAgain

MAX_TOKENS = 16_000

log = logging.getLogger("uvicorn.error")


class ClaudeExtractor(Extractor):
    name = "Claude by Anthropic"

    def __init__(self, api_key: str, model: str, http_client=None):
        self.model = model
        # The library retries by itself unless told not to. We count our own tries, so
        # that the user never waits longer than we promise.
        self.client = anthropic.Anthropic(
            api_key=api_key, timeout=TIMEOUT_SECONDS, max_retries=0, http_client=http_client
        )

    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        try:
            response = self.client.messages.parse(
                model=self.model,
                max_tokens=MAX_TOKENS,
                system=system,
                messages=[{"role": "user", "content": message}],
                output_config={"effort": "low"},
                output_format=shape,
            )
        except ValidationError:
            log.warning("AI problem: the answer did not fit the schema")
            raise TryAgain("AI gave an answer we could not use.") from None
        except anthropic.APITimeoutError:
            log.warning("AI problem: timeout")
            raise TryAgain("AI did not answer in time.") from None
        except anthropic.APIConnectionError:
            log.warning("AI problem: no connection")
            raise TryAgain("AI could not be reached.") from None
        except anthropic.RateLimitError:
            log.warning("AI problem: rate limit or spending limit")
            raise LimitReached("AI is busy right now.") from None
        except anthropic.APIStatusError as error:
            log.warning("AI problem: status %s", error.status_code)
            if error.status_code >= 500:
                raise TryAgain("AI has a problem right now.") from None
            # For example a wrong key or model name. Trying again cannot help.
            raise AIError("AI is not set up correctly on our side.") from None

        if response.stop_reason == "refusal":
            log.warning("AI problem: refusal")
            raise AIError("AI declined to read this text.")
        if response.stop_reason != "end_turn" or response.parsed_output is None:
            log.warning("AI problem: stopped with %s", response.stop_reason)
            raise TryAgain("AI gave an answer we could not use.")
        return response.parsed_output
