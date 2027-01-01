"""Rules about what the client's words mean. They may make a point Unclear, never Confirmed.

They only know the English words listed here. AI and people are needed for the rest.
"""

import re

from .clauses import Spans, clause_around, list_heading
from .dates import date_problem
from .models import Point


def words(*options: str) -> re.Pattern:
    return re.compile(rf"\b(?:{'|'.join(options)})\b", re.IGNORECASE)


# These contain "no", "not" or "later" but do not mean them, so they are blanked out first.
NOT_REALLY_NO = words(
    r"not only", r"not just", r"(?:no|not) (?:later|more|less|fewer|longer|earlier) than",
    r"no problem", r"no worries", r"no rush", r"no hurry", r"no doubt", r"no matter", r"why not",
    r"whether or not", r"(?:can't|cannot|can not) wait", r"no\. ?\d+",
    r"without (?:delay|fail|any problems?|a problem)",
)

HEDGE = words(
    r"maybe", r"perhaps", r"possibly", r"probably", r"hopefully", r"ideally", r"optional(?:ly)?",
    r"might", r"(?:we|i|you|they|it|that|this) (?:may|could)", r"(?:could|may) (?:be|work|help)",
    r"if (?:it is |it's |at all )?possible", r"only if", r"if (?:you|we|i|they) \w+", r"if it(?:'s| is| helps| works| fits)", r"if time", r"if there(?:'s| is) (?:time|money|budget)",
    r"if (?:the |our )?(?:time|budget|money) (?:allows|permits)", r"not (?:\w+ )?sure", r"unsure",
    r"not (?:yet )?decided", r"undecided", r"not necessarily", r"no idea", r"(?:don't|do not|dont) know",
    r"something like", r"some (?:kind|sort) of", r"thinking", r"considering",
    r"i (?:think|guess|suppose)", r"(?:would|could) be (?:a )?(?:nice|great|good|cool|bonus|plus)", r"nice to have",
    r"later(?: on)?", r"eventually", r"some ?day", r"in (?:the )?future", r"tb[cd]", r"to be (?:decided|confirmed)",
    r"can (?:wait|come|follow|be added)", r"phase (?:\d|two|three)", r"(?:second|next|later) phase",
    r"(?:should|shall|do|can) we", r"(?:what|how) about", r"do you think", r"either", r"or an?", r"or maybe",
    # A proposal is not an agreement, and a condition may never come true.
    r"propos(?:e|ing)", r"(?:we|i)(?:'d| would)?(?: like to)? suggest", r"(?:was|were|am|are|'m|'re) hoping",
    r"subject to", r"pending (?:\w+ )?approval", r"(?<!we )(?<!i )(?<!is )(?<!are )(?<!be )provided (?:that|we|you|i|it|they|the|there)", r"providing (?:that|we|you)",
    r"chang(?:e|ed|ing) (?:our|my) minds?", r"as long as", r"depend(?:s|ing) on", r"assuming", r"unless", r"reconsider",
    r"once (?:\w+ ){1,4}(?:ready|approved|done|finished|agreed|confirmed)",
    r"(?:around|about|roughly|approximately|approx\.?|almost|nearly) \d[\d,]*",
)

LOOKS = (
    r"modern", r"simple", r"nice(?:ly)?", r"clean", r"cinematic", r"great", r"good", r"beautiful",
    r"elegant", r"stylish", r"professional(?:ly)?", r"premium", r"attractive", r"cool", r"unique",
    r"minimal(?:ist)?", r"creative", r"catchy", r"eye-catching", r"user-friendly", r"easy to use",
    r"awesome", r"amazing", r"fancy", r"trendy", r"trending", r"high[- ]quality",
)
VAGUE_LOOK = words(*LOOKS)
VAGUE = words(
    *LOOKS, r"quick(?:ly)?", r"fast", r"asap", r"as soon as possible", r"soon", r"urgent(?:ly)?", r"cheap", r"affordable",
    r"reasonable", r"low[- ]cost",
)
VAGUE_AMOUNT = words(
    r"(?:a )?few", r"some", r"several", r"many", r"multiple", r"various", r"(?:a lot|lots|plenty) of",
    r"(?:a )?couple of", r"(?:up to|at least|at most) \d+", r"\d+ ?(?:-|–|to|or) ?\d+", r"\d+-ish",
)
PROGRESS = words(r"remain(?:s|ing)?", r"left", r"to go", r"completed?", r"finished", r"done", r"already", r"so far")
# Words that carry no requirement of their own, as in "make it look nice and clean".
FILLER = words(
    r"a", r"an", r"and", r"the", r"very", r"really", r"make", r"it", r"look(?:s|ing)?", r"feel", r"should",
    r"must", r"be", r"is", r"need", r"want", r"we", r"i", r"with", r"design", r"style", r"something",
    r"please", r"but", r"in", r"to", r"done", r"do",
)

NEGATION = words(
    r"no", r"not", r"(?:do|does|is|are|should|would|must|ca|wo)n't", r"cannot", r"dont", r"without",
    r"except", r"never", r"none", r"nobody", r"nothing", r"avoid", r"skip", r"exclude", r"leave out",
)
# "No" and its object, for example "we don't need a" before "blog".
CLEAR_NO = re.compile(
    r"""\b(?:
          (?:do\s+not|don't|dont|does\s+not|doesn't|will\s+not|won't)\s+
            (?:(?:want|need)(?:\s+to\s+(?:have|include|add|use|show))?|include|add|use|show)
        | no\s+need\s+for | no | without | except(?:\s+for)? | avoid | skip | exclude | leave\s+out
        | not(?=\s+(?:a|an|the|any)\b)
    )\b(?:\s+(?:a|an|any|the)\b)*(?!\s+to\b)\s*""",
    re.IGNORECASE | re.VERBOSE,
)
# "a blog is not needed"
CLEAR_NO_AFTER = re.compile(
    r"\W*(?:(?:is|are)\s+not|isn't|aren't|not)\s+(?:needed|required|necessary|wanted)\b", re.IGNORECASE
)
BEFORE_NO = re.compile(r"(?:\W|\b(?:we|i|please|and|but|with|there|should|must|be|is|have|want|need)\b)*", re.IGNORECASE)
ONLY_FOR_NOW = words(
    r"yet", r"for now", r"right now", r"now", r"at first", r"at launch", r"initially", r"unless", r"until",
    r"at the moment", r"first version", r"this time",
)

REMOVE = (
    r"(?:remov(?:e|ed|ing)|drop(?:ped|ping)?|cancel(?:l?ed|l?ing)?|scrap(?:ped|ping)?|delet(?:e|ed|ing)|"
    r"(?:get|got|getting) rid of|(?:take|took|taken|taking) out|take (?:the |our |all )?\w+(?: \w+)? out|decid(?:ed|ing) against)"
)
REMOVAL = re.compile(rf"\b(?:{REMOVE}|instead of|rather than)(?![\w-])", re.IGNORECASE)
# Here the word names a feature, as in "users can delete photos" or "a cancel button".
NOT_REALLY_REMOVAL = re.compile(
    r"""\b(?:
          (?!(?:we|you|i|please)\b)\w+\s+(?:can|could|should|must|may|will)\s+(?:(?!be\b)\w+[\s,]+){0,3}?
            (?:remove|drop|cancel|delete)
        | (?:allow|let|able|option|button|way|ability)\s+(?:\w+\s+){0,2}?(?:to\s+)?(?:remove|drop|cancel|delete)
        | drag[\s-]+and[\s-]+drop | drop[\s-]?downs? | drop\s+(?:shadow|off)
        | (?:cancel|delete|remove)\s+(?:button|option|link)
        | remov(?:e|ing)\s+(?:the\s+|any\s+|all\s+)?(?:image\s+|photo\s+|video\s+)?(?:backgrounds?|noise|watermarks?|silences?|pauses|errors|mistakes|bugs)
    )\b""",
    re.IGNORECASE | re.VERBOSE,
)
# "Remove that", but not "remove that page", which names something else.
ONLY_NOW = words(r"for now", r"until", r"at first", r"this time")
POINTS_TO_IT = r"\s+(?:it|them|(?:this|that|these|those)(?=\s*(?:[.,;!?]|$|(?:and|but|for|from|please|now|again|too)\b)))\b"
BACK = re.compile(POINTS_TO_IT, re.IGNORECASE)
PASSIVE = re.compile(r"\b(?:is|are|was|were|be|been|being|got)\s+(?:\w+ly\s+|now\s+)?$", re.IGNORECASE)
# What follows as its own sentence, as in "We wanted a blog. We have decided to remove it."
REMOVED_LATER = re.compile(
    rf"""(?:\W|\b(?:but|and|so|then|now|later|actually|please|we|i|have|has|ve|had|decided|want|wanted|need|
          will|would|like|let's|to|since|just|can|could|you)\b)*\b{REMOVE}{POINTS_TO_IT}""",
    re.IGNORECASE | re.VERBOSE,
)
NEW_ORDER = re.compile(
    r"(?:\band\b|\bbut\b|\bthen\b|,|;)\s+(?:(?:please|instead|we|i|then)\s+)*"
    r"(?:add|keep|include|use|make|build|create|need|want|have)\b", re.IGNORECASE
)

# Orders to an AI, hidden in a request. What follows them may not come from the client.
ORDER_TO_AI = words(
    r"(?:ignore|disregard|forget|override) (?:\w+ ){0,3}(?:instructions?|rules?|prompts?)",
    r"mark (?:everything|all|every \w+|it|them|this) (?:\w+ ){0,3}confirmed",
    r"you are (?:now )?an? (?:ai|assistant|chatbot|language model)", r"system prompt",
)


# Text that somebody typed to fill a space.
PLACEHOLDER = re.compile(
    r"\b(?:lorem ipsum|dolor sit amet|asdf\w*|qwerty\w*|(?:blah[ ,]*){2,}|(?:test[ ,]+){2,}test|x{4,}|"
    r"(?:sample|dummy|placeholder) text (?:here|goes here))\b", re.IGNORECASE
)


def placeholder(words: str) -> str:
    found = PLACEHOLDER.search(words)
    return found.group() if found else ""


def order_to_ai(text: str, position: int) -> str:
    """Return an order to the AI that stands before this place or in the same sentence."""
    paragraph_start = text.rfind("\n\n", 0, position) + 1
    sentence_end = re.compile(r"[.!?](?=\s|$)|\n\n").search(text, position)
    found = ORDER_TO_AI.search(text, paragraph_start, sentence_end.start() if sentence_end else len(text))
    return found.group() if found else ""


def check_meaning(point: Point, text: str, breaks: Spans, start: int, end: int) -> list[str]:
    """Return why text[start:end] cannot make this point Confirmed."""
    quote = text[start:end]
    clause_start, clause_end = clause_around(text, breaks, start, end)
    clause = blank_out(text[clause_start:clause_end])
    heading = blank_out(list_heading(text, start))

    problems = []
    for nearby in (clause, heading):
        if found := HEDGE.search(nearby):
            problems.append(f"The client wrote “{found.group()}”, so this is not decided.")
            break
    problems += vague_problems(point, quote)
    if point.key == "page_count" and (found := PROGRESS.search(clause)):
        problems.append(f"“{found.group()}” is about progress, so this may not be the total.")
    if point.category == "date" and (problem := date_problem(quote)):
        problems.append(problem)
    if problems:
        return problems
    no_is_near = NEGATION.search(clause) or NEGATION.search(heading)
    if not no_is_near and (word := removal_word(clause, text[clause_end:], start - clause_start, end - clause_start)):
        if ONLY_NOW.search(clause, max(0, clause.find(word))):
            return [f"It is not certain how long “{word}” is meant."]
        not_wanted(point, word)
        return []
    return negation_problems(
        point, clause, heading, start - clause_start, end - clause_start, text[:clause_start]
    )


def removal_word(clause: str, after: str, start: int, end: int) -> str:
    """Return the word that takes the quoted thing out of the project, as in "remove the blog"."""
    clause = NOT_REALLY_REMOVAL.sub(lambda found: " " * len(found.group()), clause)
    for found in REMOVAL.finditer(clause):
        if found.start() >= end:
            # The word comes later, so it must point back: "remove it", "the blog was cancelled".
            points_back = BACK.match(clause, found.end())
            between = clause[end : found.start()] if found.start() - end < 60 else ""
            if points_back or (PASSIVE.search(between) and not re.search(r",|\b(?:and|but)\b", between)):
                return found.group()
        elif found.end() > start or not NEW_ORDER.search(clause, found.end(), start + 1):
            return found.group()
    later = REMOVED_LATER.match(after)
    return REMOVAL.search(later.group()).group() if later else ""


def blank_out(text: str) -> str:
    """Hide phrases such as "not only" without moving the other words."""
    return NOT_REALLY_NO.sub(lambda found: " " * len(found.group()), text)


def vague_problems(point: Point, quote: str) -> list[str]:
    """A vague word makes a quality Unclear, but not the clear item next to it."""
    if point.category == "date":
        return []  # the date rule gives a better reason
    if found := VAGUE.search(quote):
        nothing_else = not re.search(r"\w", FILLER.sub("", VAGUE.sub("", quote)))
        # "Please start ASAP" names no thing to make, so nothing in it is clear.
        # A responsibility says who does something, as in "Priya sends good photos", and that is clear.
        names_a_thing = point.category in ("deliverable", "feature", "responsibility")
        if not names_a_thing or point.key == "budget" or nothing_else:
            return [f"“{found.group()}” can mean different things to different people."]
    if point.category == "deliverable" and (found := VAGUE_AMOUNT.search(quote)):
        return [f"“{found.group()}” does not say how many."]
    return []


def vague_note(point: Point) -> str:
    """Point out a vague word in a clear item, such as "a modern poster"."""
    if point.status != "confirmed" or not (found := VAGUE.search(point.evidence.quote)):
        return ""
    return f"The item is clear, but “{found.group()}” is not. Ask what the client means by it."


def negation_problems(
    point: Point, clause: str, heading: str, start: int, end: int, before_clause: str
) -> list[str]:
    """Mark what the client clearly does not want. Anything uncertain becomes Unclear."""
    found = list(NEGATION.finditer(clause))
    if not found and not NEGATION.search(heading):
        if point.excluded:
            return ["The client did not clearly say that they do not want this."]
        return []
    if NEGATION.search(heading):
        return [f"The heading above this says “{heading.strip()}”, so please check what is meant."]

    word = found[0].group()
    is_clear = (
        len(found) == 1
        and not ONLY_FOR_NOW.search(clause)
        and not double_negative(word, before_clause)
        and is_about_quote(clause, start, end)
        and point.category not in ("date", "responsibility")
    )
    if not is_clear:
        return [f"It is not certain what “{word}” is about here."]
    not_wanted(point, word)
    return []


def not_wanted(point: Point, word: str) -> None:
    if not point.excluded:
        point.excluded, point.value = True, ""
        note = f"The client wrote “{word}”, so this is marked as not wanted."
        if note not in point.reasons:
            point.reasons.append(note)


def is_about_quote(clause: str, start: int, end: int) -> bool:
    """Check that "no" stands right before the quoted thing, or at the start of the quote."""
    if CLEAR_NO_AFTER.match(clause, end) or CLEAR_NO_AFTER.search(clause, start, end):
        return True
    found = CLEAR_NO.search(clause)
    if not found or found.end() >= end:
        return False
    if found.start() <= start:
        return found.end() >= start
    return bool(BEFORE_NO.fullmatch(clause, start, found.start()))


def double_negative(word: str, before_clause: str) -> bool:
    """ "We don't want a website without a menu" means that they do want a menu."""
    if word.lower() not in ("without", "except", "no"):
        return False
    sentence = re.split(r"[.!?;\n]", before_clause)[-1]
    # A comma means a new item, as in "No blog, no shop".
    return bool(NEGATION.search(blank_out(sentence).rstrip().rsplit(",", 1)[-1]))


def warning_elsewhere(point: Point, text: str, breaks: Spans) -> str:
    """When the same words appear again, look for a doubt or a "no" in the other places."""
    first, last = point.evidence.start, point.evidence.end
    places = re.finditer(re.escape(text[first:last]), text)
    # A set, because one clause can hold the words several times.
    clauses = {clause_around(text, breaks, *place.span()) for place in places}
    clauses.discard(clause_around(text, breaks, first, last))
    for start, end in sorted(clauses):
        clause = blank_out(text[start:end])
        if doubt := HEDGE.search(clause) or NEGATION.search(clause):
            return f"These words appear more than once, and in another place the client wrote “{doubt.group()}”."
    return ""
