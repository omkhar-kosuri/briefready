"""What every AI provider must offer. The rest of the app uses only this file."""

from abc import ABC, abstractmethod
from typing import Literal, TypeVar

from pydantic import BaseModel, ConfigDict

from ..models import Category, MistakeKind, ProjectType
from .prompt import build_prompt

TIMEOUT_SECONDS = 30
ATTEMPTS = 2  # the first try and one retry

Shape = TypeVar("Shape", bound=BaseModel)


class AIModel(BaseModel):
    # hide_input_in_errors keeps client text out of error messages and logs.
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class ExtractedPoint(AIModel):
    key: str
    category: Category
    title: str
    # "missing" is not offered, because rules decide what is missing.
    status: Literal["confirmed", "unclear"]
    excluded: bool
    quote: str


class Extraction(AIModel):
    project_type: ProjectType
    main_item: str  # asked for separately, because AI often forgets to list it
    points: list[ExtractedPoint]


class SuggestedCheck(AIModel):
    item: int  # the number of the item in our list
    statement: str


class SuggestedChecks(AIModel):
    checks: list[SuggestedCheck]


class FoundMistake(AIModel):
    kind: MistakeKind
    point: int  # the number of the point in our list
    quote: str
    message: str


class CheckedSentence(AIModel):
    number: int  # the number of the sentence in our list
    not_covered: str  # the client's words that no point covers, or empty


class FoundMistakes(AIModel):
    sentences: list[CheckedSentence]
    mistakes: list[FoundMistake]


class AssistantAnswer(AIModel):
    answer: str
    go_to: Literal["none", "Home", "Review", "Ask", "Brief"]  # the step that helps the user next


class AIError(Exception):
    """AI could not be used. The message is written for the user.

    It says only what went wrong. The page adds what the user can do next.
    """


class LimitReached(AIError):
    """The service refused the call because of its limit (429). Another service may still answer."""


class TryAgain(Exception):
    """This attempt failed in a way that a second attempt may fix."""


class Extractor(ABC):
    """A provider only has to say how one call is made."""

    name: str  # shown to users, so they know who reads their text
    warning: str = ""  # shown next to the AI button when users must know something first

    def extract(self, masked_text: str, project_type: ProjectType) -> Extraction:
        system, message = build_prompt(masked_text, project_type)
        return self.ask_twice(system, message, Extraction)

    def ask_twice(self, system: str, message: str, shape: type[Shape]) -> Shape:
        """Ask for an answer in this shape, with one retry. The evaluation uses this too."""
        user_message = ""
        for _ in range(ATTEMPTS):
            try:
                return self.ask(system, message, shape)
            except TryAgain as problem:
                user_message = str(problem)
        raise AIError(user_message)

    @abstractmethod
    def ask(self, system: str, message: str, shape: type[Shape]) -> Shape:
        """One call. Log only the kind of problem, never the text."""
