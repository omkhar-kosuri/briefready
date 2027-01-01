"""Finds points without AI, for when AI is off, busy or not wanted.

It adds only what simple rules can prove: vague words as open points, and short, plain sentences such
as "Must have a menu page" or "No online payment". It misses much of what AI finds, and the page says so.
"""

import re

from .checklist import find_item
from .clauses import clauses, plain
from .dates import date_problem
from .meaning import PLACEHOLDER, order_to_ai, words
from .mentions import DATE
from .models import Category, Evidence, Point, Project, Status
from .tidy import GIVES, NOT_ONLY, PHOTOS, TEXT, is_main_thing, name_main_thing, split_text_and_photos, topic_key, whole_quote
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
# A date is the deadline only when the client says so. "We opened on 5 March" is no deadline.
DUE = re.compile(rf"\b(?:(?P<sure>(?:no|not) later than|deadline(?: is|:)?)|by|before|on|due)\s+(?:the\s+)?(?:{DATE.pattern})", re.IGNORECASE)
WORK = words(
    r"need(?:s|ed)?", r"wants?", r"must", r"should", r"ready", r"launch", r"live", r"finish(?:ed)?", r"done", r"deliver(?:ed|y)?", r"complete(?:d)?",
    r"deadline", r"due", r"publish(?:ed)?", r"online",
)
PAST = words(r"was", r"were", r"had", r"closed", r"opened", r"launched", r"started", r"founded")
# "My cousin will send photos", but not "customers can send photos", which is a feature.
SENDER = re.compile(
    r"(?!(?:the\s+|our\s+|my\s+)?(?:customers?|visitors?|users?|people|members?|students?|guests?|website|site|app|page|form|it|this|that|they|who)\b)"
    r"(?:\w+(?:'s)?\s+){1,4}?(?:will\s+|shall\s+|(?:am|is|are)\s+going\s+to\s+)?(?:\w+ly\s+)?" + GIVES.pattern + r"\s+(?P<what>.+)", re.IGNORECASE
)
# "I need a website for my gym" in "I need a website for my gym with 5 pages".
NEEDS_MAIN = re.compile(r"(?:(?:we|i)\s+)?(?:need|want)\s+[^,;:\d]+?(?=\s*,|\s+(?:with|by|before|no later|not later|that|which|and|in|within|on)\b)", re.IGNORECASE)
CAN = words(r"can", r"could", r"should", r"must", r"to", r"want", r"need", r"please")
ARTICLE_FIRST = re.compile(rf"^{ARTICLE}", re.IGNORECASE)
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
        if item is None or (key in used and key not in ("payment", "ordering", "deadline", "page_count")):
            key = "custom"
        used.add(key)
        name = item.title if item and key != "custom" else title[:1].upper() + title[1:]
        value = request[start:end] if key != "custom" and not excluded else ""
        points.append(Point(
            key=key, category=category, title=name[:120], value=value, status=status, excluded=excluded,
            evidence=Evidence(source="request", quote=request[start:end], start=start),
        ))

    both = []  # "not only X but also Y" asks for two things
    for found in NOT_ONLY.finditer(text):
        parts = [(found.start(name), found.start(name) + len(found[name].rstrip(" ,"))) for name in ("first", "second")]
        clear = [(start, end) for start, end in parts if not NOT_PLAIN.search(text[start:end]) and not vague_words(text[start:end])]
        if len(clear) == 2:
            both.append(found.span())
        for start, end in clear:
            add(topic_key("custom", text[start:end], project), "feature", ARTICLE_FIRST.sub("", text[start:end]), start, end, "confirmed")

    for start, end in clauses(text):
        clause = text[start:end]
        if any(start < last and end > first for first, last in both):
            continue
        inside = [word for word in vague if start <= word.start and word.end <= end]
        if PLACEHOLDER.search(clause):
            continue
        due = DUE.search(clause)
        if due and not date_problem(due.group()) and not PAST.search(clause) and not any(word.ask == UNDECIDED for word in inside):
            if due["sure"] or WORK.search(clause) or due.span() == (0, len(clause)):
                add("deadline", "date", "Deadline", start + due.start(), start + due.end(), "confirmed")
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
        is_question = text[end : end + 1] == "?"
        sender = SENDER.fullmatch(clause)
        if sender and not is_question and not CAN.search(clause) and (PHOTOS.search(sender["what"]) or TEXT.search(sender["what"])):
            key = "photos" if PHOTOS.search(sender["what"]) else "text"
            if find_item(project.project_type, key):
                add(key, "responsibility", key, start, end, "confirmed")
                continue
        excluded = NOT_WANTED.fullmatch(clause)
        found = excluded or WANTED.fullmatch(clause)
        main = None if is_question else NEEDS_MAIN.match(clause)
        if main and is_main_thing(main.group(), project):
            add("custom", "deliverable", main.group(), start, start + main.end(), "confirmed")
        if excluded and (only := PHOTOS.fullmatch(found["thing"]) or TEXT.fullmatch(found["thing"])) and project.project_type == "website":
            # It is not certain what "no photos" means: none on the site, or none to send.
            add("photos" if PHOTOS.fullmatch(only.group()) else "text", "responsibility", only.group(), start, end, "unclear", True)
        elif found and len(clause.split()) <= MAX_WORDS and not NOT_PLAIN.search(found["thing"]):
            add(topic_key("custom", clause, project), "feature", found["thing"], start, end, "confirmed", bool(excluded))
        elif (key := topic_key("custom", clause, project)) != "custom":
            add(key, "feature", clause, start, end, "confirmed")
        elif is_main_thing(clause, project) and not is_question:
            add("custom", "deliverable", clause, start, end, "confirmed")
        elif pages := PAGES.search(clause):
            if find_item(project.project_type, "page_count"):
                # "No more than 5 pages" must not become "5 pages".
                quote = whole_quote(pages.group(), clause)
                at = start + clause.index(quote)
                add("page_count", "deliverable", quote, at, at + len(quote), "confirmed")
    project.points = points[:60]
    split_text_and_photos(project)
    name_main_thing(project)
    return check_points(project)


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
