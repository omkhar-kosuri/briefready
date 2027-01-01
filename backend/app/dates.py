"""Decides whether the client's words hold a date that we can rely on."""

import re
from datetime import date

MONTHS = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
MONTH = (
    r"(?P<month>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
    r"sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?"
)
DAY = r"(?P<day>\d{1,2})(?:st|nd|rd|th)?"
YEAR = r"(?P<year>20\d\d)"

ISO = re.compile(rf"\b{YEAR}-(?P<month>\d{{1,2}})-(?P<day>\d{{1,2}})\b")
NUMERIC = re.compile(r"\b(?P<first>\d{1,2})[./-](?P<second>\d{1,2})[./-](?P<year>(?:20)?\d\d)\b")
DAY_MONTH = re.compile(rf"\b{DAY}\s+(?:of\s+)?{MONTH}(?:,?\s+{YEAR})?", re.IGNORECASE)
MONTH_DAY = re.compile(rf"\b{MONTH}\s+{DAY}\b(?:,?\s+{YEAR})?", re.IGNORECASE)
MONTH_ONLY = re.compile(
    rf"\b(?:in|by|before|until|of|early|mid|late)[\s-]+{MONTH}(?:\s+{YEAR})?", re.IGNORECASE
)

NUMBER = r"(?:an?|the|\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple)"
RELATIVE = re.compile(
    rf"\b(?:{NUMBER}\s+(?:of\s+)?(?:more\s+)?(?:hour|day|week|month|year)s?|"
    r"(?:next|this|coming)\s+\w+|today|tonight|tomorrow|weekend|"
    r"(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b",
    re.IGNORECASE,
)
SPEED = re.compile(
    r"\b(?:asap|as soon as possible|soon|quick(?:ly)?|fast|urgent(?:ly)?|shortly|immediately)\b",
    re.IGNORECASE,
)


def date_problem(text: str, today: date | None = None) -> str:
    """Return why this is not a clear date, or nothing when it is clear."""
    today = today or date.today()
    found = NUMERIC.search(text)
    if found:
        first, second = int(found["first"]), int(found["second"])
        if first <= 12 and second <= 12 and first != second:
            return f"“{found.group()}” can be read as two different dates."
        day, month = (second, first) if second > 12 else (first, second)
        return exact_date_problem(int(found["year"]) % 100 + 2000, month, day, today)

    found = ISO.search(text) or DAY_MONTH.search(text) or MONTH_DAY.search(text)
    if found:
        month = int(found["month"]) if found["month"].isdigit() else month_number(found["month"])
        # Without a year we cannot say that the date has passed. 2028 has a 29 February.
        year = int(found["year"]) if found["year"] else None
        return exact_date_problem(year or 2028, month, int(found["day"]), today if year else None)

    found = MONTH_ONLY.search(text)
    if found:
        year = int(found["year"]) if found["year"] else None
        is_past = year and (year, month_number(found["month"])) < (today.year, today.month)
        return "This date is in the past." if is_past else ""

    if found := SPEED.search(text):
        return f"“{found.group()}” is not a date."
    if found := RELATIVE.search(text):
        return f"“{found.group()}” needs a start date, and the client did not give one."
    return "These words do not hold an exact date."


def exact_date_problem(year: int, month: int, day: int, today: date | None) -> str:
    try:
        value = date(year, month, day)
    except ValueError:
        return "This date does not exist."
    return "This date is in the past." if today and value < today else ""


def month_number(name: str) -> int:
    return MONTHS.index(name[:3].lower()) + 1
