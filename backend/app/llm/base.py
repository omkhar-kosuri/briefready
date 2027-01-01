"""What every AI provider must offer. The rest of the app uses only this file."""

from typing import Literal, Protocol

from pydantic import BaseModel, ConfigDict

from ..models import Category, ProjectType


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
    points: list[ExtractedPoint]


class AIError(Exception):
    """AI could not be used. The message is written for the user.

    It says only what went wrong. The page adds what the user can do next.
    """


class Extractor(Protocol):
    name: str  # shown to users, so they know who reads their text

    def extract(self, masked_text: str, project_type: ProjectType) -> Extraction: ...
