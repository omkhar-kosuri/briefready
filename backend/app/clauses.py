"""Finds the clause around a quote, because words near a quote can change its meaning.

"Must have a menu page, maybe a blog" has two clauses, so "maybe" is only about the blog.
When it is hard to say where a clause ends, we keep it long. A longer clause can only make
us more careful.
"""

import re

# Words after "maybe" or "not" that point back: "a blog, maybe later", "a shop, not now".
POINTS_BACK = (
    r"(?:later|now|yet|needed|required|necessary|wanted|sure|next|in|after|before|if|when|for|"
    r"until|unless|only|not|at|right|this|today|really|so)\b"
)

# A comma, "and" or "but" ends a clause only when one of these follows.
NEW_START = rf"""(?:
      (?:maybe|perhaps|possibly|probably|no|not|never)\s+(?!{POINTS_BACK})\w
    | (?:might|could)\s+(?:add|want|need|include|have|like)\b
    | (?:don't|dont|do\s+not)\s+(?:want|need|include|add|use|show|make)\b
    | (?:we|i)\s+(?:need|want|must|require|will|would\s+like)\b
    | (?:must|need|needs|please|also)\b
)"""

BREAK = re.compile(
    rf"""
      [.!;](?=\s|$)                                  # the end of a sentence, but not "2.5"
    | \?(?!\s*(?:no|not|yes|maybe|perhaps|possibly|probably)\b)        # "Online payment? No." stays together
    | \n(?=[ \t]*(?:\n|[-*•]|\d+[.)]|(?-i:[A-Z])))      # a new paragraph, list item or line
    | (?:,\s*(?:and\s+|but\s+)?|(?<!\s)\s+and\s+|(?<!\s)\s+but\s+)(?={NEW_START})
    | (?<!\s)\s+(?=(?:without|except|with\s+no)\b)          # "a website without a shop"
    """,
    re.IGNORECASE | re.VERBOSE,
)

LIST_ITEM = re.compile(r"\s*(?:[-*•]|\d+[.)])\s")


def plain(text: str) -> str:
    """Make curly apostrophes straight. The length stays the same, so positions still fit."""
    return text.replace("’", "'").replace("‘", "'")


Spans = list[tuple[int, int]]


def find_breaks(text: str) -> Spans:
    """Done once for each request, because a request can have many points."""
    return [found.span() for found in BREAK.finditer(text)]


def clause_around(text: str, breaks: Spans, start: int, end: int) -> tuple[int, int]:
    """Return where the clause that holds text[start:end] begins and ends."""
    clause_start, clause_end = 0, len(text)
    for break_start, break_end in breaks:
        if break_end <= start:
            clause_start = break_end
        elif break_start >= end:
            clause_end = break_start
            break
    return clause_start, clause_end


def list_heading(text: str, position: int) -> str:
    """For an item in a list, return the heading above it, such as "Not needed:"."""
    lines = text[:position].split("\n")
    current = lines.pop() + text[position:].split("\n")[0]
    if not LIST_ITEM.match(current):
        return ""
    for line in reversed(lines):
        if line.strip() and not LIST_ITEM.match(line):
            return line if line.rstrip().endswith(":") else ""
    return ""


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
