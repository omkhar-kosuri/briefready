"""Repairs common slips in what AI returns, before the rules check the labels.

AI quotes "online orders" and leaves out "maybe", or puts two wishes into one point. Every repair
uses only words that stand in the request.
"""

import re

from .checklist import find_item
from .clauses import plain
from .models import Evidence, Point, Project

# Words right before or after a quote that change its meaning.
BEFORE = re.compile(
    r"""(?:^|(?<=[\s(,.;:!?]))(?:(?:
          (?:no|not)\s+(?:later|earlier|more|less|fewer)\s+than | at\s+(?:most|least) | up\s+to
        | (?:we\s+|i\s+)?(?:do\s+not|don't|dont)\s+(?:want|need|use|include|add)
        | no | not(?!\s+(?:only|just)\b) | maybe | perhaps | possibly | probably | optionally | ideally | without
      )\s+(?:(?:any|a|an|the)\s+)?)+$""",
    re.IGNORECASE | re.VERBOSE,
)
AFTER = re.compile(r",?\s+(?:if\s+(?:at\s+all\s+)?possible|if\s+time\s+(?:allows|permits)|(?:is|are)\s+not\s+needed)\b", re.IGNORECASE)

NOT_ONLY = re.compile(
    r"\bnot\s+(?:only|just)\s+(?P<first>[^.;!?\n]+?)(?:\s*,?\s+but\s+(?:also\s+)?|\s*,\s*also\s+)(?P<second>[^.;!?\n]+)", re.IGNORECASE
)
PHOTOS = re.compile(r"\b(?:photo(?:graph)?s?|pictures?|images?)\b", re.IGNORECASE)
TEXT = re.compile(r"\b(?:texts?|copy|wording|content)\b", re.IGNORECASE)

# AI quotes "Priya will send the text" and leaves out "and photos".
AND_THE_OTHER = re.compile(r"\s*(?:,|and|&)+\s*(?:(?:all|the|our|some)\s+)*(?:photo(?:graph)?s?|pictures?|images?|texts?|copy|content)\b", re.IGNORECASE)
GIVES = re.compile(r"\b(?:send|sends|provide|provides|supply|supplies|give|gives|write|writes|share|shares|bring|brings|upload|uploads)\b", re.IGNORECASE)

SMALL = r"(?:a|an|the|no|not|maybe|perhaps|we|i|you|us|our|want|wants|need|to|for|should|must|can|could|be|able|have|with|customers?|visitors?|users?|people|clients?|through|via|by|using|please|also|online|on|site|website|accept|take|place|make|do|don't|allow|possible|if|option|options|system|feature|integration|support)"
ORDERING = re.compile(rf"(?:{SMALL}\W+)*(?:orders?|ordering)(?:\W+{SMALL})*\W*", re.IGNORECASE)
PROVIDER = r"(?:razorpay|stripe|paypal|paytm|phonepe|google\s+pay|gpay|upi|cards?|checkout|gateway)"
PAYMENT = re.compile(
    rf"(?:(?:{SMALL}|{PROVIDER})\W+)*(?:pay|paying|payments?|{PROVIDER})(?:\W+(?:{SMALL}|{PROVIDER}|payments?))*\W*", re.IGNORECASE
)


WEBSITE = r"web ?sites?|sites?|landing pages?|web ?pages?|web apps?|online (?:shops?|stores?)|portals?|portfolios?"
VIDEO = r"videos?|reels?|films?|trailers?|teasers?|animations?"
OTHER = (
    r"apps?|logos?|posters?|flyers?|leaflets?|brochures?|banners?|(?:menu |business |greeting )?cards?|illustrations?|presentations?|"
    r"catalogues?|e-?books?|reports?|invitations?|designs?"
)
MADE = {"website": WEBSITE, "video": VIDEO, "general": f"{WEBSITE}|{VIDEO}|{OTHER}"}
SMALL_START = r"(?:(?:we|i)\s+)?(?:(?:need|want|would\s+like)\s+)?(?:(?:an?|the|my|our|new|one)\s+)*"


def is_main_thing(words: str, project: Project) -> bool:
    """Whether these words name the whole project, as in "a website for my gym", and not a part of it."""
    return bool(re.fullmatch(
        rf"{SMALL_START}(?:(?!(?:on|in|of|at|for|from|to|with|and|or|no|not|my|our|the|an?)\b)[\w'-]+\s+){{0,3}}?(?:{MADE[project.project_type]})"
        r"(?:\s+for\s+[^,;:\d]{1,60})?[\s.,!]*", plain(words), re.IGNORECASE
    ))


def name_main_thing(project: Project) -> None:
    """The website itself is what gets delivered. It is not a feature of the website."""
    item = find_item(project.project_type, "deliverable")
    for point in project.points:
        words = point.value if point.key == "features" else point.title
        if point.key not in ("custom", "features") or point.category not in ("feature", "deliverable") or point.excluded:
            continue
        if not is_main_thing(words, project):
            continue
        point.category = "deliverable"
        shorter = re.sub(rf"^{SMALL_START}", "", words, flags=re.IGNORECASE)
        renamed, words = shorter != words, shorter
        if item and point.evidence and not any(each.key == item.key for each in project.points):
            point.key, point.title, point.value = item.key, item.title, words
        elif point.key == "features":
            point.key, point.title, point.value = "custom", (words[:1].upper() + words[1:])[:120], ""
        elif renamed:
            point.title = (words[:1].upper() + words[1:])[:120]


def whole_quote(quote: str, request: str) -> str:
    """Add "No", "Maybe" or "no later than" when AI left it out of the quote."""
    start = request.find(quote)
    if not quote.strip() or start < 0:
        return quote
    end = start + len(quote)
    text = plain(request)
    if found := BEFORE.search(text[max(0, start - 60) : start]):
        start -= len(found.group())
    if found := AFTER.match(text, end):
        end = found.end()
    if GIVES.search(quote) and re.search(rf"(?:{PHOTOS.pattern}|{TEXT.pattern})$", text[start:end], re.IGNORECASE):
        if found := AND_THE_OTHER.match(text, end):
            end = found.end()
    return request[start:end]


def topic_key(key: str, quote: str, project: Project) -> str:
    """Give ordering and payment their own checklist item, so the right question is asked."""
    if project.project_type != "website" or key not in ("custom", "features"):
        return key
    words = plain(quote)
    if ORDERING.fullmatch(words):
        return "ordering"
    return "payment" if PAYMENT.fullmatch(words) else key


def split_not_only(project: Project) -> None:
    """ "Not only a shop but also a blog" asks for both, so each gets a point of its own."""
    for found in NOT_ONLY.finditer(project.original_request):
        whole_start, whole_end = found.span()
        parts = [(found[name].strip(), found.start(name)) for name in ("first", "second")]
        together = [point for point in project.points if covers(point, project, [part for part, _ in parts])]
        model = together[0] if together else None
        project.points = [point for point in project.points if point not in together]
        for part, start in parts:
            known = [
                point for point in project.points if point.evidence and point.evidence.quote
                and whole_start <= project.original_request.find(point.evidence.quote) < whole_end
                and (point.evidence.quote in part or part in point.evidence.quote)
            ]
            for point in known:
                point.excluded = False  # "not only" is not a "no"
            if not known:
                project.points.append(Point(
                    key="custom", category=model.category if model else "feature",
                    title=(part[0].upper() + part[1:])[:120], status="confirmed",
                    evidence=Evidence(source="request", quote=part, start=start),
                ))


def covers(point: Point, project: Project, parts: list[str]) -> bool:
    return bool(point.evidence) and all(part in point.evidence.quote for part in parts)


def split_text_and_photos(project: Project) -> None:
    """ "I will send all photos and text" answers two checklist items."""
    def is_real(point: Point) -> bool:
        return bool(point.evidence) and point.evidence.quote in project.original_request

    for point in project.points if project.project_type == "website" else []:
        # AI sometimes gives "Priya will send the text and photos" a name of its own.
        if point.key != "custom" or point.category != "responsibility" or point.excluded or not is_real(point):
            continue
        quote = point.evidence.quote
        key = "text" if TEXT.search(quote) else "photos" if PHOTOS.search(quote) else ""
        if key and GIVES.search(quote) and not any(each.key == key for each in project.points):
            point.key, point.title, point.value = key, key.capitalize(), quote
    for point in list(project.points):
        if point.key not in ("text", "photos") or not point.evidence:
            continue
        other, pattern = ("photos", PHOTOS) if point.key == "text" else ("text", TEXT)
        if not is_real(point) or not pattern.search(point.evidence.quote):
            continue
        # Words that AI made up must not stand in the way of the real ones.
        project.points = [each for each in project.points if each.key != other or is_real(each)]
        if not any(each.key == other for each in project.points):
            copy = point.model_copy(deep=True)
            copy.key, copy.title = other, other.capitalize()
            project.points.append(copy)
