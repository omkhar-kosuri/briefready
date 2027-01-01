"""Compares points about the same thing: merges repeats and finds disagreements."""

import re

from .dates import MONTH, month_number
from .models import Point

# These can have several answers, so two different ones do not disagree.
MANY_ANSWERS = {"features", "deliverable", "style", "content", "content_owner", "footage", "hosting", "custom"}

NUMBER_WORDS = ("zero one two three four five six seven eight nine ten eleven twelve").split()
NUMBER = re.compile(rf"\d[\d,]*(?:\.\d+)?k?\b|\b(?:{'|'.join(NUMBER_WORDS)})\b", re.IGNORECASE)
RANK = {"confirmed": 0, "unclear": 1}


def from_request(points: list[Point]) -> list[Point]:
    """A client reply is newer than the request, so the two are not compared."""
    return [point for point in points if point.evidence and point.evidence.source == "request"]


def subject(point: Point) -> str:
    return point.title.strip().casefold() if point.key == "custom" else point.key


def merge_repeats(points: list[Point]) -> list[Point]:
    """Keep one of several equal points. The more careful label wins."""
    kept: dict[tuple, Point] = {}
    repeats = []
    for point in from_request(points):
        same = (point.key, subject(point), point.evidence.quote.casefold(), point.excluded)
        first = kept.setdefault(same, point)
        if first is not point:
            repeats.append(id(point))
            if RANK[point.status] > RANK[first.status]:
                first.status, first.reasons = point.status, point.reasons
    return [point for point in points if id(point) not in repeats]


def find_conflicts(points: list[Point]) -> list[tuple[Point, str]]:
    """Return each point that disagrees with another one, and the reason."""
    found = []
    compared = from_request(points)
    for point in compared:
        for other in compared:
            if point is not other and point.key == other.key and subject(point) == subject(other):
                if disagree(point, other):
                    found.append((point, f"This disagrees with “{shorten(other.evidence.quote)}”."))
                    break
    return found


def disagree(one: Point, two: Point) -> bool:
    if one.excluded != two.excluded:
        return True
    if one.key in MANY_ANSWERS or one.excluded:
        return False
    first, second = one.evidence.quote, two.evidence.quote
    numbers, others = numbers_in(first), numbers_in(second)
    if numbers and others:
        # "5 March" and "5 March 2027" agree, so one may hold more detail than the other.
        return not (numbers <= others or others <= numbers)
    first, second = first.casefold(), second.casefold()
    return first not in second and second not in first


def numbers_in(text: str) -> set[float]:
    numbers = set()
    for word in NUMBER.findall(text):
        word = word.lower().replace(",", "")
        if word in NUMBER_WORDS:
            numbers.add(float(NUMBER_WORDS.index(word)))
        else:
            numbers.add(float(word[:-1]) * 1000 if word.endswith("k") else float(word))
    if numbers:
        numbers |= {float(month_number(found["month"])) for found in re.finditer(rf"\b{MONTH}", text, re.IGNORECASE)}
    return numbers


def adds_numbers(ai_text: str, known: str) -> bool:
    """Whether AI wrote a number that is nowhere in the words we know."""
    # "It may be one page" is not about the month. "One" is often just a normal word.
    ai_text = re.sub(r"\bmay\b", " ", ai_text)
    return not numbers_in(ai_text) - {1.0} <= numbers_in(known)


def shorten(quote: str) -> str:
    return quote if len(quote) <= 120 else quote[:119] + "…"
