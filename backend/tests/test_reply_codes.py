import pytest

from app.reply_codes import ReplyError, read_codes


def read(reply, known=(1, 2, 3, 4, 5)):
    codes = read_codes(reply, lambda _: list(known))
    return codes and (codes.set_number, [(a.question, a.letter, a.words) for a in codes.answers])


ABC = (1, [(1, "B", ""), (2, "N", ""), (3, "A", "")])


@pytest.mark.parametrize(
    "reply",
    ["S1: 1B 2N 3A", "s1: 1b 2n 3a", "S1:1B,2N,3A", "S1: 1B2N3A", "S 1 : 1 B , 2 N , 3 A", "S1\n1B\n2N\n3A",
     "s1 1b 2n 3a", "S1: 1B. 2N. 3A.", "  S1:  1B   2N;3A  ", "Hi! S1: 1B 2N 3A. Thank you", "S1: 1B and 2N and 3A please",
     "S1: 1B 1b 2N 3A", "S1: 1B\nS1: 2N 3A", "S1: 1B 2N 3A 👍"],
)
def test_ways_to_write_the_same_reply(reply):
    assert read(reply) == ABC


@pytest.mark.parametrize(
    ("reply", "answers"),
    [
        ("S1: 3X our own words", [(3, "X", "our own words")]),
        ("S1: 1X by phone, 2A", [(1, "X", "by phone"), (2, "A", "")]),
        ("S1: 1X\n2A", [(1, "X", ""), (2, "A", "")]),
        ("S1: 1X 10 photos in 5 weeks 2A", [(1, "X", "10 photos in 5 weeks"), (2, "A", "")]),
        ("S1: 1X 5 a week", [(1, "X", "5 a week")]),
        ("S1: 1X 5k at most", [(1, "X", "5k at most")]),
        ("S1: 1B but only on weekdays 2A", [(1, "B", "but only on weekdays"), (2, "A", "")]),
        ("S1: 1B or C", [(1, "B", "or C")]),
        ("S1: 1X 5 March 2099", [(1, "X", "5 March 2099")]),
    ],
)
def test_own_words(reply, answers):
    assert read(reply) == (1, answers)


@pytest.mark.parametrize(
    ("reply", "message"),
    [
        ("1B", "set number is missing"), ("1B 2A", "set number is missing"), ("S1", "no answers"),
        ("S1:", "could not be read"), ("S1: 1BB", "could not be read"), ("S1: yes", "could not be read"),
        ("S1: 1A 1B", "two different answers"), ("S1: 1B 2A 1N", "two different answers"),
        ("S1: 1B S2: 1A", "more than one set"),
    ],
)
def test_replies_that_cannot_be_used(reply, message):
    with pytest.raises(ReplyError, match=message):
        read(reply)


@pytest.mark.parametrize("reply", ["yes please", "We sell 5 a week", "My phone is a Galaxy S21", "Use the S21 colours", "👍"])
def test_normal_sentences(reply):
    assert read(reply) is None


def test_long_replies_are_fast():
    for piece in ("1B ", "S1:", "s1 ", "1", " ", "S1: 1X 5"):
        try:
            read((piece * 2000)[:2000])
        except ReplyError:
            pass
