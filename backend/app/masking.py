"""Hides emails and phone numbers before text goes to an AI provider.

This cannot catch everything, for example "name at gmail dot com". When in doubt it hides
too much: a long number range may be masked as a phone number, and is restored later.
"""

import re

EMAIL = re.compile(r"[\w.+%-]+@[\w-]+(?:\.[\w-]+)+")
# Dates such as 2027-03-05 and 05-03-2027 look like phone numbers, so they are skipped.
DATE = r"\d{4}-\d{1,2}-\d{1,2}\b|\d{1,2}[-.]\d{1,2}[-.]\d{4}\b"
PHONE = re.compile(rf"(?<![\w₹$€£])(?!{DATE})\+?\(?\d(?:[ \t\u00a0().-]{{0,3}}\d){{7,14}}(?!\w)")


def mask(text: str) -> tuple[str, dict[str, str]]:
    """Return the masked text, and a list that says what each placeholder stands for."""
    originals: dict[str, str] = {}
    text = hide(text, EMAIL, "EMAIL", originals)
    return hide(text, PHONE, "PHONE", originals), originals


def hide(text: str, pattern: re.Pattern, label: str, originals: dict[str, str]) -> str:
    number = 0
    source = text

    def replace(match: re.Match) -> str:
        nonlocal number
        found = match.group()
        if label == "PHONE" and not is_phone(found):
            return found
        for placeholder, original in originals.items():
            if original == found:
                return placeholder  # the same contact always gets the same placeholder
        number += 1
        # The client may have typed "[EMAIL_1]" themselves. Skip that number if so.
        while f"[{label}_{number}]" in source:
            number += 1
        placeholder = f"[{label}_{number}]"
        originals[placeholder] = found
        return placeholder

    return pattern.sub(replace, text)


def is_phone(found: str) -> bool:
    """Short numbers are more often amounts, unless they start with a plus sign."""
    digits = sum(character.isdigit() for character in found)
    return digits >= (8 if "+" in found else 9)


def restore(text: str, originals: dict[str, str]) -> str:
    for placeholder, original in originals.items():
        text = text.replace(placeholder, original)
    return text
