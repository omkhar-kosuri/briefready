"""Splits a client's reply into answers. It only reads, it does not change anything.

"S1: 1B 2N 3X by phone" becomes set 1 with three answers.
"""

import re
from dataclasses import dataclass

EXAMPLE = 'Use codes like "S1: 1B 2A".'

# "S1:" always starts a set. Without the colon, a code must follow, so "S21 phone" is not one.
SET = re.compile(r"(?<!\w)S\s*(\d{1,3})\s*(?::|[,.\s-]\s*(?=\d{1,2}\s*[A-Z](?![A-Z])))", re.IGNORECASE)
CODE = re.compile(r"[\s,.;]*(\d{1,2})\s*([A-Z])(?![A-Z])", re.IGNORECASE)
# Inside the client's own words we are stricter, so that "5 a week" is not read as 5A.
CODE_IN_WORDS = re.compile(r"(?<!\w)(\d{1,2})[ABCDXN](?!\w)", re.IGNORECASE)
ONLY_CODES = re.compile(r"(?:[\s,.;]*\d{1,2}\s*[A-Z](?![A-Z]))+[\s,.;]*", re.IGNORECASE)
# Words that do not change an answer.
POLITE = re.compile(r"\b(?:please|thanks|thank you|hi|hello|ok|okay|and|regards|best)\b", re.IGNORECASE)


class ReplyError(ValueError):
    """A reply we cannot use. The message is written for the user."""


@dataclass
class Answer:
    question: int
    letter: str
    words: str  # what the client wrote after the letter


@dataclass
class Codes:
    set_number: int
    answers: list[Answer]
    other_words: str  # words before the codes, which belong to no question


def read_codes(reply: str, question_numbers) -> Codes | None:
    """Return the codes, or nothing when the reply is a normal sentence.

    question_numbers is a function that returns the question numbers of a set.
    """
    sets = list(SET.finditer(reply))
    if not sets:
        if ONLY_CODES.fullmatch(reply):
            raise ReplyError("The set number is missing. " + EXAMPLE)
        if re.fullmatch(r"\s*S\s*\d{1,3}\s*", reply, re.IGNORECASE):
            raise ReplyError("There are no answers after the set number. " + EXAMPLE)
        return None
    numbers = {int(found[1]) for found in sets}
    if len(numbers) > 1:
        raise ReplyError("This reply has answers to more than one set. Please paste one set at a time.")
    number = numbers.pop()
    known = question_numbers(number)
    answers: list[Answer] = []
    ends = [found.start() for found in sets[1:]] + [len(reply)]
    for found, end in zip(sets, ends):
        answers += read_answers(reply[found.end() : end], known)
    return Codes(number, without_repeats(answers), meaningful(reply[: sets[0].start()]))


def read_answers(text: str, known: list[int]) -> list[Answer]:
    answers = []
    position = 0
    while found := CODE.match(text, position):
        number, letter = int(found[1]), found[2].upper()
        position = found.end()
        if letter != "X" and CODE.match(text, position):
            next_code = position
        else:  # after X come the client's own words
            next_code = next_in_words(text, position, known)
        answers.append(Answer(number, letter, meaningful(text[position:next_code])))
        position = next_code
    if not answers:
        raise ReplyError("The answers after the set number could not be read. " + EXAMPLE)
    return answers


def next_in_words(text: str, position: int, known: list[int]) -> int:
    for found in CODE_IN_WORDS.finditer(text, position):
        if int(found[1]) in known:
            return found.start()
    return len(text)


def meaningful(text: str) -> str:
    """Return the words, or nothing when they are only polite or only punctuation."""
    return text.strip(" \t\r\n,.;:-") if re.search(r"\w", POLITE.sub("", text)) else ""


def without_repeats(answers: list[Answer]) -> list[Answer]:
    kept: dict[int, Answer] = {}
    for answer in answers:
        first = kept.setdefault(answer.question, answer)
        if (first.letter, first.words) != (answer.letter, answer.words):
            raise ReplyError(f"Question {answer.question} has two different answers. Nothing was changed.")
    return list(kept.values())
