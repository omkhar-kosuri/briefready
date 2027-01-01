"""Keeps an item from being called Missing when the request does mention it.

These rules only notice that a topic comes up. They cannot tell what was decided, so the item
becomes Unclear, with the client's words, and never Confirmed.
"""

import re

from .clauses import clauses, plain
from .dates import DAY_MONTH, ISO, MONTH_DAY, MONTH_ONLY, NUMBER, NUMERIC
from .meaning import VAGUE_LOOK, order_to_ai, words
from .models import Evidence, Point, Project

MENTIONED = "The request mentions this, but our rules cannot tell what was decided."

COUNT = r"(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|single|few|several|many|multiple|some)"
DATE = re.compile("|".join(
    re.sub(r"\(\?P<\w+>", "(?:", rule.pattern) for rule in (NUMERIC, ISO, DAY_MONTH, MONTH_DAY, MONTH_ONLY)
), re.IGNORECASE)
# These words say enough on their own, so the rest of the sentence is not quoted.
SOON = words(r"asap", r"as soon as possible", r"soon", r"urgent(?:ly)?", r"quickly", r"immediately", r"tomorrow", r"tonight")
WHEN = words(
    r"deadlines?", r"due (?:date|by|on|in)", r"launch(?:es|ed)? (?:date|on|by|in|before)",
    rf"(?:in|within|after) {NUMBER} (?:of )?(?:more )?(?:hour|day|week|month|year)s?",
    r"(?:by|before|this|next|coming) (?:(?:the )?end of )?(?:the |this |next )?(?:week(?:end)?|month|year|(?:mon|tues|wednes|thurs|fri|satur|sun)day)",
)
MAKES = (
    r"websites?|web ?sites?|landing pages?|apps?|logos?|posters?|flyers?|leaflets?|brochures?|banners?|menu cards?|business cards?|"
    r"cards?|designs?|illustrations?|presentations?|slides|catalogues?|e-?books?|reports?|invitations?|videos?|reels?|labels?|packaging"
)
# What to look for, for each item of the checklists. Items that are too general are left out.
TOPICS: dict[str, tuple[re.Pattern, ...]] = {
    "page_count": (words(rf"{COUNT}[ -](?:\w+ )?pages?", r"(?:number of|how many) pages", r"one-pager"),),
    "text": (words(r"texts?(?! (?:me|us)\b)", r"wording", r"copywriting", r"content"),),
    "photos": (words(r"photo(?:graph)?s?", r"pictures?", r"images?"),),
    "deadline": (DATE, WHEN, SOON),
    "approver": (words(r"approv\w+", r"sign(?:s|ed)?[ -]off", r"final (?:say|decision|call)"),),
    "revisions": (words(r"revisions?", r"rounds? of (?:changes|edits|feedback)", rf"{COUNT} (?:rounds?|changes)"),),
    "budget": (words(r"budgets?", r"(?:rs\.?|inr|usd|eur) ?\d[\d,]*", r"\d[\d,]*k? ?(?:rupees|dollars|euros|inr|usd|eur)"), re.compile(r"[₹$€£] ?\d")),
    "hosting": (words(r"hosting", r"domains?"),),
    "ordering": (words(r"orders?", r"ordering"),),
    "payment": (words(r"pay", r"payments?", r"razorpay", r"upi", r"stripe", r"paypal", r"paytm"),),
    "style": (VAGUE_LOOK, words(r"style", r"colou?rs?", r"looks? like")),
    "length": (words(rf"{COUNT}[ -]?(?:seconds?|secs?|s|minutes?|mins?)(?: long)?", r"length", r"duration", r"how long"),),
    "footage": (words(r"footage", r"clips?", r"recordings?", r"rushes"),),
    "footage_size": (words(r"\d+ ?(?:gb|mb|tb)"),),
    "format": (words(r"vertical", r"horizontal", r"landscape", r"portrait", r"square"), re.compile(r"\b(?:16:9|9:16|1:1|4:5)\b")),
    "music": (words(r"music", r"songs?", r"soundtrack"),),
    "captions": (words(r"captions?", r"subtitles?"),),
    "file_type": (words(r"mp4", r"mov", r"file type"),),
    "content_owner": (words(r"texts?(?! (?:me|us)\b)", r"content", r"photos?", r"pictures?", r"images?"),),
    "deliverable": (words(rf"(?:{MAKES})"),),
}


def find_mention(key: str, text: str) -> tuple[int, int] | None:
    """The first clause that mentions this item. Orders to an AI are not the client's words."""
    spans = clauses(text)
    for rule in TOPICS.get(key, ()):
        for found in rule.finditer(text):
            if order_to_ai(text, found.start()):
                continue
            if rule is SOON:
                return found.span()
            return next(((start, end) for start, end in spans if start <= found.start() < end), found.span())
    return None


def is_only_mentioned(point: Point) -> bool:
    from_request = point.evidence is not None and point.evidence.source == "request"
    return from_request and point.status == "unclear" and MENTIONED in point.reasons and not point.reviewed_by_user


def settle_mentions(project: Project, required: list[tuple[str, str, str]]) -> None:
    """Turn a Missing item into an Unclear one when the request mentions it. `required` holds key, category and title."""
    text = plain(project.original_request)
    settled = {point.key for point in project.points if point.status != "missing" and not is_only_mentioned(point)}
    if "content" in settled:  # older briefs have one item for text and photos together
        settled |= {"text", "photos"}
    project.points = [
        point for point in project.points
        if not (is_only_mentioned(point) and (point.key in settled or point.key in project.not_needed))
    ]
    listed = {point.key: point for point in project.points}
    for key, category, title in required:
        if key not in listed and key not in settled and key not in project.not_needed and find_mention(key, text):
            listed[key] = Point(key=key, category=category, title=title, status="missing")
            project.points.append(listed[key])
    for point in project.points:
        if point.status != "missing" or point.key in project.not_needed or not (place := find_mention(point.key, text)):
            continue
        quote = project.original_request[place[0] : place[1]]
        point.status, point.value, point.reasons = "unclear", quote, [MENTIONED]
        point.evidence = Evidence(source="request", quote=quote, start=place[0])
