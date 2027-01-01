"""Finds points without AI, for when AI is off, busy or not wanted.

It adds only what simple rules can prove: vague words as open points, and short, plain sentences such
as "Must have a menu page" or "No online payment". It misses much of what AI finds, and the page says so.
"""

import re

from .checklist import find_item
from .clauses import find_breaks, plain
from .meaning import PLACEHOLDER, order_to_ai
from .models import Category, Evidence, Point, Project, Status
from .tidy import topic_key
from .vague_words import UNDECIDED, VagueWord, vague_words
from .verify import check_points

MAX_WORDS = 7
LOOK, FAST = "What exactly do you mean? Can you show an example?", "How fast, or by which exact date?"
WHICH_DATE, BUDGET = "Which exact date?", "What is your budget?"
TOPICS: dict[str, tuple[str, Category]] = {
    LOOK: ("style", "style"), FAST: ("deadline", "date"), WHICH_DATE: ("deadline", "date"), BUDGET: ("budget", "constraint"),
}

ARTICLE = r"(?:(?:an?|the|any)\s+)?"
WANTED = re.compile(rf"(?:(?:it|we|i)\s+)?(?:must\s+have|must\s+include|needs?|want|please\s+(?:add|include))\s+{ARTICLE}(?P<thing>.+)", re.IGNORECASE)
NOT_WANTED = re.compile(rf"(?:no|(?:(?:we|i)\s+)?(?:do\s+not|don't)\s+(?:want|need|include|add))\s+{ARTICLE}(?P<thing>.+)", re.IGNORECASE)
# Words that make a short sentence say more than "we want this thing".
NOT_PLAIN = re.compile(
    r"[,;:()\d]|\b(?:and|or|but|if|unless|until|to|that|which|who|when|because|than|from|by|before|after|not|no|help|idea|problem|later|only)\b",
    re.IGNORECASE,
)
HEDGE_START = re.compile(rf"(?:(?:maybe|perhaps|possibly|probably|we\s+might\s+(?:want|need|add))\s+)?{ARTICLE}", re.IGNORECASE)
HEDGE_END = re.compile(r"[\s,]+(?:if\s+possible|maybe|perhaps)$", re.IGNORECASE)
PAGES = re.compile(r"(?<![\w.,-])\d{1,3}(?:\s+|-)pages?\b", re.IGNORECASE)
BETWEEN = re.compile(r"\s*(?:,|&|\band\b)?\s*", re.IGNORECASE)


def find_by_rules(project: Project) -> Project:
    project = project.model_copy(deep=True)
    request = project.original_request
    text = plain(request)
    vague = vague_words(request)
    points: list[Point] = []
    used: set[str] = set()

    def add(key: str, category: Category, title: str, start: int, end: int, status: Status, excluded: bool = False) -> None:
        if status == "confirmed" and order_to_ai(text, start):
            return
        item = find_item(project.project_type, key) if key != "custom" else None
        if item is None or (key in used and key not in ("payment", "ordering")):
            key = "custom"
        used.add(key)
        name = item.title if item and key != "custom" else title[:1].upper() + title[1:]
        points.append(Point(
            key=key, category=category, title=name[:120], status=status, excluded=excluded,
            evidence=Evidence(source="request", quote=request[start:end], start=start),
        ))

    for start, end in clauses(text):
        clause = text[start:end]
        inside = [word for word in vague if start <= word.start and word.end <= end]
        if PLACEHOLDER.search(clause):
            continue
        if any(word.ask == UNDECIDED for word in inside):
            if len(clause.split()) <= MAX_WORDS + 3:
                thing = HEDGE_END.sub("", clause[HEDGE_START.match(clause).end():]).strip()
                add(topic_key("custom", clause, project), "feature", thing or clause, start, end, "unclear")
            else:
                for word in inside:
                    add("custom", "other", word.words, word.start, word.end, "unclear")
            continue
        for group in side_by_side(inside, text):
            key, category = TOPICS.get(group[0].ask, ("custom", "other"))
            first, last = group[0].start, group[-1].end
            if group[0].words.lower() in ("fast", "quick"):  # "fast loading" is about the thing, not the date
                key, category = "custom", "other"
            add(key, category, request[first:last], first, last, "unclear")
        if inside:
            continue
        excluded = NOT_WANTED.fullmatch(clause)
        found = excluded or WANTED.fullmatch(clause)
        if found and len(clause.split()) <= MAX_WORDS and not NOT_PLAIN.search(found["thing"]):
            add(topic_key("custom", clause, project), "feature", found["thing"], start, end, "confirmed", bool(excluded))
        elif (key := topic_key("custom", clause, project)) != "custom":
            add(key, "feature", clause, start, end, "confirmed")
        elif pages := PAGES.search(clause):
            if find_item(project.project_type, "page_count"):
                at = start + pages.start()
                add("page_count", "deliverable", pages.group(), at, start + pages.end(), "confirmed")
    project.points = points[:60]
    return check_points(project)


def clauses(text: str) -> list[tuple[int, int]]:
    """Where each clause stands, without the spaces and the full stop around it."""
    spans, position = [], 0
    for break_start, break_end in [*find_breaks(text), (len(text), len(text))]:
        piece = text[position:break_start]
        words = piece.strip(" \t\n.,!?-*•")
        if words:
            start = position + piece.index(words)
            spans.append((start, start + len(words)))
        position = break_end
    return spans


def side_by_side(words: list[VagueWord], text: str) -> list[list[VagueWord]]:
    """ "simple, modern" is one wish, and so needs one question."""
    groups: list[list[VagueWord]] = []
    for word in words:
        last = groups[-1][-1] if groups else None
        if last and last.ask == word.ask and BETWEEN.fullmatch(text[last.end : word.start]):
            groups[-1].append(word)
        else:
            groups.append([word])
    return groups
