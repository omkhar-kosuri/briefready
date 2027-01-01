"""Turns a request into checked points with the help of AI."""

import re

from .checklist import find_item
from .llm.base import ExtractedPoint, Extractor
from .masking import mask, restore
from .meaning import VAGUE_LOOK
from .models import MAX_REQUEST, Evidence, Model, Point, Project, ProjectType
from .tidy import name_main_thing, split_not_only, split_text_and_photos, topic_key, whole_quote
from .verify import check_points

MAX_AI_POINTS = 60

WORD = re.compile(r"[^\W_]+")
SMALL_WORDS = set("a an the and or of for to in on with by from at as is are be page pages feature item".split())
# These name the kind of point and add nothing to what the client asked for.
NAMING_WORDS = set(
    "amount audience budget choice color colour contact content contents date deadline delivery design duration "
    "file format language languages length limit location mood music number person platform preference "
    "requirement responsibility size style target text time timeline timing tone type wish".split()
)


LANGUAGES = set(
    "english hindi telugu tamil kannada malayalam marathi bengali gujarati punjabi urdu odia assamese sanskrit spanish "
    "french german italian portuguese dutch arabic chinese mandarin japanese korean russian turkish".split()
)
LANGUAGE_FILLER = set("it its in only both all language must should be is and or the text content site website page pages video written".split())
LOOK = rf"(?:(?:very|really)\s+)?{VAGUE_LOOK.pattern}"
# Vague words that stand right before the thing itself, as in "a simple, modern website".
LOOK_BEFORE = re.compile(
    rf"{LOOK}(?:\s*(?:,|and|&)*\s*{LOOK})*\s+(?!(?:and|or|but|on|for|in|with|at|to|that|which|by|from|enough|as|when|if|so)\b)(?=\w)",
    re.IGNORECASE,
)


class Analysis(Model):
    project: Project
    suggested_type: ProjectType  # the kind of project AI thinks this is


def analyse(project: Project, extractor: Extractor) -> Analysis:
    masked_text, originals = mask(project.original_request)
    extraction = extractor.extract(masked_text, project.project_type)
    project = project.model_copy(deep=True)
    project.points = [
        to_point(found, originals, project) for found in extraction.points[:MAX_AI_POINTS]
    ]
    add_main_item(restore(extraction.main_item, originals).strip(), project)
    split_not_only(project)
    split_text_and_photos(project)
    name_main_thing(project)
    add_hidden_style(project)
    name_without_looks(project)
    return Analysis(project=check_points(project), suggested_type=extraction.project_type)


def to_point(found: ExtractedPoint, originals: dict[str, str], project: Project) -> Point:
    """Use as little AI wording as possible: names from our checklist, values from the client."""
    quote = restore(found.quote, originals)[:MAX_REQUEST]
    is_real = bool(quote.strip()) and quote in project.original_request
    quote = whole_quote(quote, project.original_request)
    if is_real and is_language(quote):
        # AI likes to call this a style, or the answer to who writes the text.
        return Point(key="custom", category="constraint", title="Language", value="" if found.excluded else quote,
                     status=found.status, excluded=found.excluded, evidence=Evidence(source="request", quote=quote))
    item = find_item(project.project_type, topic_key(found.key, quote, project))
    title, value = (item.title, quote) if item else name_for(restore(found.title, originals).strip(), quote)
    return Point(
        key=item.key if item else "custom",
        category=item.category if item else found.category,
        title=title[:120] or "Unnamed point",
        # Like in manual mode, the answer to a checklist item is the client's own words.
        # Words the client never wrote must not appear as an answer.
        value=value if is_real and not found.excluded else "",
        status=found.status,
        excluded=found.excluded,
        evidence=Evidence(source="request", quote=quote) if quote.strip() else None,
    )


def is_language(quote: str) -> bool:
    """Only when the words say nothing else, as in "must be in English"."""
    said = {word.casefold() for word in WORD.findall(quote)}
    return bool(said & LANGUAGES) and said <= LANGUAGES | LANGUAGE_FILLER


def name_without_looks(project: Project) -> None:
    """Call "a modern website" just "Website", when another point already asks about "modern".

    The quote stays whole. Words that nobody asks about stay in the name, so they are never lost.
    """
    asked = " ".join(
        point.evidence.quote.casefold() for point in project.points if point.category == "style" and point.evidence
    )
    for point in project.points:
        if point.category not in ("deliverable", "feature") or point.excluded:
            continue
        field = "title" if point.key == "custom" else "value" if point.key in ("deliverable", "features") else ""
        words = getattr(point, field) if field else ""
        looks = [each.group().casefold() for each in VAGUE_LOOK.finditer(words)]
        shorter = LOOK_BEFORE.sub("", words).strip()
        if shorter and shorter != words and all(re.search(rf"\b{re.escape(each)}\b", asked) for each in looks):
            setattr(point, field, shorter[0].upper() + shorter[1:] if field == "title" else shorter)


def name_for(ai_title: str, quote: str) -> tuple[str, str]:
    """Return a name for a point outside the checklist, and its value.

    The name goes into the brief, so AI may not add anything to it. "Blog with comments" for the
    words "a blog" becomes "A blog". A name such as "Colour preference" is fine next to "green".
    """
    if not quote.strip():
        return ai_title, ""
    known = [word.casefold() for word in WORD.findall(quote)]
    added = [
        word for word in (each.casefold() for each in WORD.findall(ai_title))
        if word not in SMALL_WORDS and not any(same_word(word, other) for other in known)
    ]
    if ai_title and not added:
        return ai_title, ""
    if ai_title and set(added) <= NAMING_WORDS:
        return ai_title, quote
    own_words = " ".join(quote.split())
    return own_words[0].upper() + own_words[1:], ""


def same_word(one: str, other: str) -> bool:
    """Also true for forms of a word, such as "orders" and "ordering"."""
    if one == other:
        return True
    shared = 0
    for first, second in zip(one, other):
        if first != second:
            break
        shared += 1
    return shared >= max(4, min(len(one), len(other)) - 1)


def add_main_item(quote: str, project: Project) -> None:
    """AI often lists the details but forgets the main thing, such as the website itself."""
    if not quote or quote not in project.original_request:
        return  # never add words the client did not write
    for point in project.points:
        known = point.evidence.quote if point.evidence else ""
        names_a_thing = point.key in ("custom", "deliverable") and point.category in ("deliverable", "feature")
        if known == quote or (known and names_a_thing and (quote in known or known in quote)):
            return
    item = find_item(project.project_type, "deliverable")
    project.points.insert(
        0,
        Point(key=item.key if item else "custom", category="deliverable",
              title=item.title if item else (quote[0].upper() + quote[1:])[:120], value=quote if item else "",
              status="confirmed", evidence=Evidence(source="request", quote=quote)),
    )


def add_hidden_style(project: Project) -> None:
    """AI sometimes hides vague words in a clear item, as in "a modern poster".

    Then nobody would ask what "modern" means, so the words become an Unclear point.
    """
    item = find_item(project.project_type, "style")
    if any(point.key == "style" or point.category == "style" for point in project.points):
        return
    for point in project.points:
        quote = point.evidence.quote if point.evidence else ""
        found = list(VAGUE_LOOK.finditer(quote))
        if found and quote in project.original_request and point.category in ("deliverable", "feature"):
            words = quote[found[0].start() : found[-1].end()]
            project.points.append(
                Point(key=item.key if item else "custom", category="style",
                      title=item.title if item else "Style", value=words,
                      status="unclear", evidence=Evidence(source="request", quote=words))
            )
            return
