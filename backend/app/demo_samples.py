"""The made-up clients in every new demo. They are built with the real rules, not written by hand."""

from .models import Category, Evidence, Point, Project, ProjectType, Status
from .questions import ask_next
from .replies import preview_reply
from .verify import check_points

DEVELOPER = "Sam Rivera"

Sample = tuple[str, str, str, Project]  # client, contact, project name, project


def quoted(
    key: str, category: Category, title: str, quote: str, status: Status = "unclear", excluded: bool = False
) -> Point:
    return Point(
        key=key, category=category, title=title, value="" if excluded or key == "custom" else quote, status=status, excluded=excluded,
        evidence=Evidence(source="request", quote=quote),
    )


def project(kind: ProjectType, request: str, points: list[Point]) -> Project:
    return check_points(Project(original_request=request, project_type=kind, points=points))


def answered(before: Project, reply: str) -> Project:
    return check_points(preview_reply(before, reply).project)


def sample_clients() -> list[Sample]:
    bakery = project(
        "website",
        "Need a simple, modern bakery website in one month. Must have a menu page. Maybe online orders. No online payment.",
        [
            quoted("custom", "feature", "Menu page", "Must have a menu page", "confirmed"),
            quoted("payment", "feature", "Online payment", "No online payment", "confirmed", excluded=True),
            quoted("style", "style", "Visual style", "simple, modern"),
            quoted("deadline", "date", "Deadline", "in one month"),
            quoted("ordering", "feature", "Ordering", "Maybe online orders"),
        ],
    )
    reel = project(
        "video",
        "Make a cinematic reel for our gym quickly. Use trending music. It is for phones.",
        [
            quoted("style", "style", "Visual style", "cinematic"),
            quoted("deadline", "date", "Deadline", "quickly"),
            quoted("music", "feature", "Music", "Use trending music"),
        ],
    )
    # Under 15 s, and filming, which adds work. The next set asks for a clear yes.
    reel = ask_next(answered(ask_next(reel), "S1: 1A 2C"))
    flyer = project(
        "general",
        "We need something that helps parents find our maths classes. It should look friendly. Maybe also a poster.",
        [
            quoted("style", "style", "Look", "It should look friendly"),
            quoted("custom", "deliverable", "Poster", "Maybe also a poster"),
        ],
    )
    # "No online payments" and "pay through Razorpay" disagree, so the client must say which one is right.
    saree = project(
        "website",
        "Need a website for my saree shop with 5 pages. No online payments. Customers should pay through Razorpay.",
        [
            quoted("custom", "deliverable", "Website for my saree shop", "a website for my saree shop", "confirmed"),
            quoted("page_count", "deliverable", "Number of pages", "5 pages", "confirmed"),
            quoted("payment", "feature", "Online payment", "No online payments", "confirmed", excluded=True),
            quoted("payment", "feature", "Online payment", "Customers should pay through Razorpay", "confirmed"),
        ],
    )
    wedding = project(
        "video",
        "Edit our wedding film. It must be ready by 10 March. Please finish it by 5 March. I will send the footage.",
        [
            quoted("custom", "deliverable", "Wedding film", "our wedding film", "confirmed"),
            quoted("deadline", "date", "Deadline", "by 10 March", "confirmed"),
            quoted("deadline", "date", "Deadline", "by 5 March", "confirmed"),
            quoted("footage", "responsibility", "Footage", "I will send the footage", "confirmed"),
        ],
    )
    clinic = project(
        "website",
        "Website for my dental clinic. Launch no later than 20 March. My sister will send the photos and I will write the text. "
        "We need 4 pages. Must have appointment booking. No blog. I approve the design myself.",
        [
            quoted("custom", "deliverable", "Website for my dental clinic", "Website for my dental clinic", "confirmed"),
            quoted("deadline", "date", "Deadline", "no later than 20 March", "confirmed"),
            quoted("photos", "responsibility", "Photos", "My sister will send the photos", "confirmed"),
            quoted("text", "responsibility", "Text", "I will write the text", "confirmed"),
            quoted("page_count", "deliverable", "Number of pages", "4 pages", "confirmed"),
            quoted("custom", "feature", "Appointment booking", "Must have appointment booking", "confirmed"),
            quoted("custom", "feature", "Blog", "No blog", "confirmed", excluded=True),
            quoted("approver", "responsibility", "Who approves", "I approve the design myself", "confirmed"),
        ],
    )
    return [
        ("Sunrise Bakery", "Meera Shah", "Bakery website", ask_next(bakery)),
        ("Pulse Gym", "Leo Martins", "Gym reel", reel),
        ("Bright Maths Club", "Aisha Khan", "Material for parents", flyer),
        ("Lotus Sarees", "Kavya Rao", "Saree shop website", ask_next(saree)),
        ("Nila & Arjun", "Nila Das", "Wedding film", ask_next(wedding)),
        ("Smile Dental Clinic", "Dr. Farah Ali", "Clinic website", clinic),
    ]
