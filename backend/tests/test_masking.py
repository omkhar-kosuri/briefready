import pytest

from app.masking import mask, restore


@pytest.mark.parametrize(
    "contact",
    ["asha@example.com", "a.b+shop@mail.example.co.in", "+91 98765 43210", "9876543210",
     "(020) 7946 0958", "+1-202-555-0143", "098765-43210"],
)
def test_contacts_are_hidden_and_come_back(contact):
    text = f"Contact: {contact}, thanks."
    masked, originals = mask(text)
    assert contact not in masked
    assert restore(masked, originals) == text


@pytest.mark.parametrize(
    "text",
    ["Launch on 2027-03-05", "Launch on 05-03-2027", "Budget ₹1,50,000", "Budget 20000 to 30000",
     "We need 5 pages and 3 videos", "Follow @bakery"],
)
def test_ordinary_numbers_stay(text):
    assert mask(text) == (text, {})


def test_same_contact_gets_the_same_placeholder():
    masked, originals = mask("a@b.com or c@d.com or a@b.com")
    assert masked == "[EMAIL_1] or [EMAIL_2] or [EMAIL_1]"
    assert originals == {"[EMAIL_1]": "a@b.com", "[EMAIL_2]": "c@d.com"}


def test_a_placeholder_typed_by_the_client_is_left_alone():
    text = "Write [EMAIL_1] on the page. Mail a@b.com"
    masked, originals = mask(text)
    assert masked == "Write [EMAIL_1] on the page. Mail [EMAIL_2]"
    assert restore(masked, originals) == text
