"""The chat assistant. AI answers questions about this brief and about how BriefReady works.

It only talks. It cannot change the brief, and an answer with a number that nobody gave, such as
an invented price or date, is not shown.
"""

import re
import secrets
from typing import Annotated, Literal

from pydantic import Field

from .conflicts import adds_numbers
from .llm.base import AssistantAnswer, Extractor
from .llm.prompt import build_assistant_prompt
from .masking import mask, restore
from .mistakes import describe
from .models import Model, Project

MAX_ANSWER = 1500
# Numbers that only count lines, name a step or belong to a Reply Code are no facts about the project.
NOT_FACTS = re.compile(
    r"^\s*\d+[.)]\s|\b[1-4]\.? (?:Home|Review|Ask|Brief)\b|\bsteps? [1-4]\b|\bS\d+\b|\b\d[A-DNX]\b|"
    r"\b\d+ (?:of (?:the|your) )?(?:confirmed|unclear|missing|open)\b", re.MULTILINE
)
ADDED_NUMBER = (
    "I do not show the answer I got, because it contained a number that is not in your brief or your "
    "question. Numbers such as prices and dates must come from your client."
)


class ChatMessage(Model):
    role: Literal["user", "assistant"]
    text: Annotated[str, Field(min_length=1, max_length=2000)]


class ChatInput(Model):
    project: Project | None = None
    messages: Annotated[list[ChatMessage], Field(min_length=1, max_length=12)]


class ChatAnswer(Model):
    text: str
    go_to: Literal["", "Home", "Review", "Ask", "Brief"] = ""
    refused: bool = False  # our rules did not show what AI said


def answer(messages: list[ChatMessage], project: Project | None, extractor: Extractor) -> ChatAnswer:
    """Call it with a checked project."""
    brief = describe_brief(project) if project else "The user has not started a brief yet."
    chat = "\n".join(f"{'User' if each.role == 'user' else 'You'}: {each.text}" for each in messages)
    divider = f"\n<x{secrets.token_hex(6)}>\n"
    masked, originals = mask(brief + divider + chat)
    masked_brief, masked_chat = masked.split(divider)
    system, message = build_assistant_prompt(masked_brief, masked_chat)
    found = extractor.ask_twice(system, message, AssistantAnswer)
    text = restore(found.answer, originals).strip()[:MAX_ANSWER]
    # What the assistant said before is no proof, so only the user's own messages count.
    asked = " ".join(each.text for each in messages if each.role == "user")
    # Without our own line numbers and counts: "3 missing" must not allow "3 March".
    facts = [project.original_request, *(describe(0, point) for point in project.points)] if project else []
    if not text or adds_numbers(NOT_FACTS.sub(" ", text), " ".join(["two", asked, *facts])):
        return ChatAnswer(text=ADDED_NUMBER, refused=True)
    return ChatAnswer(text=text, go_to="" if found.go_to == "none" else found.go_to)


def describe_brief(project: Project) -> str:
    counts = ", ".join(
        f"{sum(point.status == status for point in project.points)} {status}" for status in ("confirmed", "unclear", "missing")
    )
    lines = [describe(number, point) for number, point in enumerate(project.points, start=1)]
    warnings = [f"- {each.title}: {each.what}" for each in project.rule_warnings]
    return "\n".join([
        f"Kind of project: {project.project_type}", "The client's request:", project.original_request,
        f"Points ({counts}):", *(lines or ["None yet."]), "BriefGuard warnings:", *(warnings or ["None."]),
    ])
