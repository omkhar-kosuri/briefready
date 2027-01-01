"""Compares points about the same thing: merges repeats and finds disagreements."""

import re

from .dates import MONTH, month_number
from .models import Point

# These can have several answers, so two different ones do not disagree.
MANY_ANSWERS = {"features", "deliverable", "style", "content", "text", "photos", "content_owner", "footage", "hosting", "custom"}

# Two ways to order or to pay can both be wanted. Only a yes and a no disagree.
SEVERAL_WAYS = {"ordering", "payment"}
PAYS_ONLINE = re.compile(
    r"\b(?:online payments?|pay(?:ments?|ing)? online|card payments?|payment gateway|razorpay|stripe|paypal|paytm|upi|online checkout)\b",
    re.IGNORECASE,
)
# "No UPI" still allows cards, so only a general "no" rules out every way to pay online.
NO_ONLINE_PAYMENT = re.compile(r"\b(?:online payments?|pay(?:ments?|ing)? online|payment gateway|online checkout)\b", re.IGNORECASE)
PAYS_IN_PERSON = re.compile(r"\b(?:cash|on delivery|in person|offline|(?:in|at) (?:the|our|my) (?:shop|store|counter|cafe|salon|gym|studio|desk))\b", re.IGNORECASE)
# Words that say nothing about which thing is meant.
COMMON_WORDS = set(
    "a an the and or of for to in on with by from at as is are be no not don't dont do does without never we i you they "
    "want wants need needs should must have has can will please add include any our my your page pages feature features "
    "item website site maybe also only just use fine".split()
)

NUMBER_WORDS = ("zero one two three four five six seven eight nine ten eleven twelve").split()
NUMBER = re.compile(rf"\d[\d,]*(?:\.\d+)?k?\b|\b(?:{'|'.join(NUMBER_WORDS)})\b", re.IGNORECASE)
RANK = {"confirmed": 0, "unclear": 1}
DISAGREES = "This disagrees with"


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
        other = next((each for each in compared if in_conflict(point, each)), None)
        if other:
            found.append((point, f"{DISAGREES} “{shorten(other.evidence.quote)}”."))
    return found


def in_conflict(one: Point, two: Point) -> bool:
    if one is two:
        return False
    same_item = one.key == two.key and subject(one) == subject(two)
    return (same_item and disagree(one, two)) or payment_conflict(one, two)


def conflict_groups(points: list[Point]) -> list[list[Point]]:
    """Points that disagree with each other, together. Two sides of one conflict need one answer."""
    left = from_request(points)
    groups = []
    while left:
        group = [left.pop(0)]
        for point in group:  # the group grows while we go through it
            joined = [each for each in left if in_conflict(point, each)]
            left = [each for each in left if each not in joined]
            group += joined
        if len(group) > 1:
            groups.append(group)
    return groups


def payment_conflict(one: Point, two: Point) -> bool:
    """ "No online payment" and "pay through Razorpay" disagree, whatever the points are called."""
    if one.excluded == two.excluded:
        return False
    no, yes = (each.evidence.quote for each in ((one, two) if one.excluded else (two, one)))
    return bool(NO_ONLINE_PAYMENT.search(no) and PAYS_ONLINE.search(yes) and not PAYS_IN_PERSON.search(yes))


def same_thing(one: Point, two: Point) -> bool:
    """Whether two quotes name the same thing. "A contact form" and "no booking form" do not."""
    first, second = (
        {word.rstrip("s") for word in re.findall(r"[\w']+", each.evidence.quote.casefold()) if word not in COMMON_WORDS}
        for each in (one, two)
    )
    return bool(first and second) and (first <= second or second <= first)


def disagree(one: Point, two: Point) -> bool:
    if one.excluded != two.excluded:
        return one.key not in MANY_ANSWERS | {"payment"} or same_thing(one, two)
    if one.key in MANY_ANSWERS | SEVERAL_WAYS or one.excluded:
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
