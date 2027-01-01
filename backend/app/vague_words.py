"""Finds the vague words in a message, so that the page can underline them while the user types.

These are rules, not AI. They know only the words listed here and in meaning.py, and they change
no label.
"""

import re

from .clauses import plain
from .dates import NUMBER
from .meaning import HEDGE, LOOKS, PLACEHOLDER, blank_out, words
from .models import Model

MAX_FOUND = 100

UNDECIDED = "Do you want this or not?"
HOW_MANY = "How many exactly?"
WHICH_DATE = "Which exact date?"

# "Good morning" is not a wish for something good.
GREETING = words(
    r"good (?:morning|afternoon|evening|day)", r"(?:nice|great|good) to (?:meet|talk|speak|hear)(?: \w+)?", r"fast food",
    r"hope (?:you|all|this)[^.!?\n]*",
)
# These hedges also have an ordinary meaning, as in "customers can follow us" or "red or blue".
ORDINARY = words(r"or an?", r"or", r"can (?:come|follow|be added)", r"(?:we|i|you|they|it) (?:may|could)", r"either")

RULES = (
    (PLACEHOLDER, "This looks like filler. What should stand here?"),
    (words(*LOOKS), "What exactly do you mean? Can you show an example?"),
    (words(r"quick(?:ly)?", r"fast"), "How fast, or by which exact date?"),
    (words(r"asap", r"as soon as possible", r"soon", r"urgent(?:ly)?", r"shortly", r"immediately"), WHICH_DATE),
    (
        words(
            rf"(?:in|within|after) {NUMBER} (?:of )?(?:more )?(?:hour|day|week|month|year)s?",
            r"(?:this|next|coming) (?:week(?:end)?|month|year|few days)", r"tomorrow", r"tonight",
            r"(?:the )?end of (?:the |this |next )?(?:week|month|year)",
            r"(?:by|before|until|next|this|coming) (?:mon|tues|wednes|thurs|fri|satur|sun)day(?!,? (?:the )?\d)",
        ),
        WHICH_DATE,
    ),
    (words(r"cheap", r"affordable", r"reasonable", r"low[- ]cost", r"low budget", r"good price"), "What is your budget?"),
    (words(r"(?:around|about|roughly|approximately|approx\.?|almost|nearly) \d[\d,]*"), HOW_MANY),
    (
        words(r"(?:a )?few", r"some", r"several", r"many", r"multiple", r"various", r"(?:a lot|lots|plenty) of", r"(?:a )?couple of"),
        HOW_MANY,
    ),
    (words(r"etc", r"and so on", r"and more", r"stuff", r"things like(?: that)?", r"something", r"whatever"), "What exactly belongs to this?"),
    (HEDGE, UNDECIDED),
)


class VagueWord(Model):
    start: int
    end: int
    words: str
    ask: str


def vague_words(text: str) -> list[VagueWord]:
    searched = GREETING.sub(lambda found: " " * len(found.group()), blank_out(plain(text)))
    found = [
        VagueWord(start=match.start(), end=match.end(), words=text[match.start() : match.end()], ask=ask)
        for rule, ask in RULES
        for match in rule.finditer(searched)
        if not (rule is HEDGE and ORDINARY.fullmatch(match.group()))
    ]
    # Where two rules find the same place, the longer words say more. The order of RULES decides the rest.
    found.sort(key=lambda each: each.start - each.end)
    kept: list[VagueWord] = []
    for each in found:
        if all(each.end <= other.start or each.start >= other.end for other in kept):
            kept.append(each)
    return sorted(kept, key=lambda each: each.start)[:MAX_FOUND]
