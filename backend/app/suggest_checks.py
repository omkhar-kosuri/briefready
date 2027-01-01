"""Lets AI suggest Done-when Checks. Python refuses the ones that add facts or cannot be tested."""

from .conflicts import numbers_in
from .done_checks import done_items, words_of
from .llm.base import Extractor, SuggestedChecks
from .llm.prompt import build_checks_prompt
from .masking import mask, restore
from .meaning import ORDER_TO_AI, VAGUE, VAGUE_AMOUNT
from .models import DoneCheck, Project

MAX_CHECK = 300


def suggest_checks(project: Project, extractor: Extractor) -> Project:
    """Add a suggestion for each item that has no check yet. None of them is accepted."""
    project = project.model_copy(deep=True)
    points = {point.id: point for point in project.points}
    empty = [item for item in done_items(project) if item.state == "none"]
    if not empty:
        return project
    lines = []
    for number, item in enumerate(empty, start=1):
        lines.append(f"{number}. {one_line(item.item)}")
        if evidence := points[item.point_id].evidence:
            lines.append(f"   Client's words: {one_line(evidence.quote)}")
    for point in project.points:
        if point.status == "confirmed" and point.excluded:
            lines.append(f"Not wanted: {one_line(words_of(point))}")

    masked_text, originals = mask("\n".join(lines))
    system, message = build_checks_prompt(masked_text)
    answer = extractor.ask_twice(system, message, SuggestedChecks)
    found = {}
    for check in answer.checks:
        text = one_line(restore(check.statement, originals))
        if 1 <= check.item <= len(empty) and check.item not in found:
            item = empty[check.item - 1]
            evidence = points[item.point_id].evidence
            if is_usable(text, f"{item.item} {evidence.quote if evidence else ''}"):
                found[check.item] = DoneCheck(point_id=item.point_id, item=item.item, text=text, accepted=False)
    project.done_checks += [found[number] for number in sorted(found)]
    return project


def is_usable(text: str, known: str) -> bool:
    """A check must not add a number, and must not use words that people read differently."""
    if not text or len(text) > MAX_CHECK or ORDER_TO_AI.search(text):
        return False
    if VAGUE.search(text) or VAGUE_AMOUNT.search(text):
        return False
    return numbers_in(text) - {1.0} <= numbers_in(known)  # "one" is often just a normal word


def one_line(text: str) -> str:
    return " ".join(text.split())
