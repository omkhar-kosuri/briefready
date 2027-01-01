"""Talks to Google Gemini with Google's official library."""

import logging

from google import genai
# The library has no public names for these errors yet, so its version is fixed in
# requirements.txt. Run the tests before changing that version.
from google.genai import _interactions_errors as errors
from google.genai import types
from pydantic import ValidationError

from .base import TIMEOUT_SECONDS, AIError, Extractor, LimitReached, Shape, TryAgain

MAX_TOKENS = 16_000

log = logging.getLogger("uvicorn.error")


class GeminiExtractor(Extractor):
    name = "Google Gemini"
    warning = (
        "On Gemini’s free plan, Google uses the text to improve its products, and people may read it. "
        "Do not use AI for confidential or personal information."
    )

    def __init__(self, api_key: str, model: str, http_client=None):
        self.model = model
        # We count our own tries, as in the other adapters.
        options = types.HttpOptions(
            timeout=TIMEOUT_SECONDS * 1000,  # this library counts in milliseconds
            retry_options=types.HttpRetryOptions(attempts=1),
            httpx_client=http_client,
        )
        self.client = genai.Client(api_key=api_key, http_options=options)

    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        try:
            response = self.client.interactions.create(
                model=self.model,
                system_instruction=system,
                input=message,
                store=False,  # do not keep the conversation for later use
                generation_config={"thinking_level": "low", "max_output_tokens": MAX_TOKENS},
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": shape.model_json_schema(),
                },
            )
        except errors.APITimeoutError:
            log.warning("AI problem: timeout")
            raise TryAgain("AI did not answer in time.") from None
        except errors.APIConnectionError:
            log.warning("AI problem: no connection")
            raise TryAgain("AI could not be reached.") from None
        except errors.APIStatusError as error:
            log.warning("AI problem: status %s", error.status_code)
            if error.status_code == 429:
                raise LimitReached("AI is busy right now.") from None
            if error.status_code >= 500:
                raise TryAgain("AI has a problem right now.") from None
            # For example a wrong key or model name. Trying again cannot help.
            raise AIError("AI is not set up correctly on our side.") from None

        if response.status != "completed":
            log.warning("AI problem: stopped with %s", response.status)
            raise TryAgain("AI gave an answer we could not use.")
        try:
            return shape.model_validate_json(response.output_text or "")
        except ValidationError:
            log.warning("AI problem: the answer did not fit the schema")
            raise TryAgain("AI gave an answer we could not use.") from None
