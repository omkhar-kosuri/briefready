import pytest

from app.demo import LIFETIME, MAX_CLIENTS, MAX_DEMOS, DemoError, Demos
from app.models import Project
from app.questions import ask_next


@pytest.fixture
def login(client):
    """Call the API as the owner of a sign-in code."""
    def call(code, path, body=None):
        headers = {"Authorization": f"Bearer {code}"}
        address = f"/api/demo{path}"
        return client.get(address, headers=headers) if body is None else client.post(address, json=body, headers=headers)
    return call


@pytest.fixture
def developer(client):
    return client.post("/api/demo", json={}).json()["code"]


@pytest.fixture
def clients(login, developer):
    return {each["name"]: each for each in login(developer, "/clients").json()}


def answer(login, code, *answers):
    seen = login(code, "/my-project").json()["seen"]
    given = [dict(zip(("number", "letter", "words"), each)) for each in answers]
    return login(code, "/my-project/answers", {"seen": seen, "answers": given})


def test_each_login_knows_who_it_is(login, developer, clients):
    assert login(developer, "/me").json()["role"] == "developer"
    assert login(clients["Pulse Gym"]["code"], "/me").json() == {"role": "client", "name": "Pulse Gym"}
    assert login("wrong", "/me").status_code == 401
    assert login("", "/clients").status_code == 401


def test_a_client_sees_only_their_own_project(login, clients):
    code = clients["Sunrise Bakery"]["code"]
    text = login(code, "/my-project").text
    assert "menu page" in text
    for other in ("Pulse Gym", "Bright Maths", "user_notes", "mistake_check"):
        assert other not in text
    other_id = clients["Pulse Gym"]["id"]
    for path in ("/clients", f"/clients/{other_id}", f"/clients/{clients['Sunrise Bakery']['id']}"):
        assert login(code, path).status_code == 403
    assert login(code, "/delete", {}).status_code == 403


def test_demos_are_separate(client, login, clients):
    stranger = client.post("/api/demo", json={}).json()["code"]
    assert login(stranger, f"/clients/{clients['Pulse Gym']['id']}").status_code == 404


def test_an_answer_reaches_the_developer_with_proof(login, developer, clients):
    bakery = clients["Sunrise Bakery"]
    assert answer(login, bakery["code"], (1, "B", ""), (2, "X", "about seven, maybe")).status_code == 200
    record = login(developer, f"/clients/{bakery['id']}").json()
    points = {point["key"]: point for point in record["project"]["points"]}
    assert points["ordering"]["status"] == "confirmed"
    assert points["ordering"]["evidence"]["reply_code"] == "S1: 1B"
    assert points["page_count"]["status"] == "unclear"  # own words are read by a person first
    assert record["unanswered"] == 3
    assert record["changed_by"] == "client"
    assert "own login, S1: 1B" in record["project"]["history"][0]["cause"]
    gym = login(developer, f"/clients/{clients['Pulse Gym']['id']}").json()
    assert gym["version"] == clients["Pulse Gym"]["version"]


def test_both_logins_show_the_same_consequences(login, developer, clients):
    bakery = clients["Sunrise Bakery"]
    path = f"/clients/{bakery['id']}"
    view = answer(login, bakery["code"], (1, "C", ""), (2, "A", ""), (3, "A", ""), (4, "A", ""), (5, "D", "")).json()
    record = login(developer, path).json()
    assert view["consequences"] == record["consequences"]
    assert [(each["feature"], each["state"]) for each in view["consequences"]] == [("Order form (takes longer)", "waiting")]

    project = ask_again(record["project"])  # the developer asks for a clear yes
    saved = login(developer, f"{path}/project", {"version": record["version"], "project": project})
    assert saved.status_code == 200
    first = login(bakery["code"], "/my-project").json()["questions"][0]
    assert first["extra_work"]["scope"] == "Form validation and order submission"
    assert answer(login, bakery["code"], (1, "A", "")).json()["consequences"][0]["state"] == "agreed"


def ask_again(project):
    return ask_next(Project.model_validate(project)).model_dump()


def test_saying_no_to_extra_work(login, clients):
    view = answer(login, clients["Pulse Gym"]["code"], (1, "B", "")).json()
    assert view["consequences"][0]["state"] == "declined"
    assert not any("film it" in line for line in view["agreed"])


def test_an_old_page_cannot_overwrite_an_answer(login, developer, clients):
    bakery = clients["Sunrise Bakery"]
    path = f"/clients/{bakery['id']}"
    old = login(developer, path).json()
    answer(login, bakery["code"], (1, "B", ""))
    response = login(developer, f"{path}/project", {"version": old["version"], "project": old["project"]})
    assert response.status_code == 409
    assert login(developer, path).json()["counts"]["confirmed"] == old["counts"]["confirmed"] + 1


def test_nobody_agrees_to_words_they_have_not_read(login, developer, clients):
    bakery = clients["Sunrise Bakery"]
    seen = login(bakery["code"], "/my-project").json()["seen"]
    record = login(developer, f"/clients/{bakery['id']}").json()
    record["project"]["question_sets"][0]["questions"][0]["options"][2]["scope"] = "Much more work"
    login(developer, f"/clients/{bakery['id']}/project", {"version": record["version"], "project": record["project"]})
    given = {"seen": seen, "answers": [{"number": 1, "letter": "C"}]}
    assert login(bakery["code"], "/my-project/answers", given).status_code == 409


@pytest.mark.parametrize("given", [
    (2, "X", "about 3B"), (2, "X", "see S1: 1A"), (2, "X", "  "), (2, "B", "but small"), (9, "A", ""), (4, "D", ""),
])
def test_answers_we_cannot_use_change_nothing(login, clients, given):
    code = clients["Sunrise Bakery"]["code"]
    before = login(code, "/my-project").json()
    assert answer(login, code, (1, "B", ""), given).status_code == 422
    assert login(code, "/my-project").json() == before


def test_the_same_question_cannot_be_answered_twice(login, clients):
    code = clients["Sunrise Bakery"]["code"]
    assert answer(login, code, (1, "B", "")).status_code == 200
    assert answer(login, code, (1, "A", "")).status_code == 422


def test_a_new_client_starts_empty(login, developer):
    new = {"name": " Fern Cafe ", "contact": "Jo", "project_name": "Menu"}
    record = login(developer, "/clients", new).json()
    assert (record["name"], record["project"]) == ("Fern Cafe", None)
    assert login(record["code"], "/my-project").json()["questions"] == []
    assert login(developer, "/clients", {**new, "name": "   "}).status_code == 422
    for _ in range(MAX_CLIENTS):
        last = login(developer, "/clients", new)
    assert last.status_code == 409


def test_deleting_the_demo_ends_every_login(login, developer, clients):
    assert login(developer, "/delete", {}).status_code == 200
    assert login(developer, "/me").status_code == 401
    assert login(clients["Pulse Gym"]["code"], "/me").status_code == 401


def test_demos_end_after_a_day_and_never_fill_the_memory():
    now = [0.0]
    demos = Demos(clock=lambda: now[0])
    first = demos.create()
    demos.open(first)
    now[0] = LIFETIME + 1
    with pytest.raises(DemoError):
        demos.open(first)
    codes = []
    for _ in range(MAX_DEMOS + 1):
        now[0] += 1
        codes.append(demos.create())
    assert len(demos.demos) == MAX_DEMOS
    demos.open(codes[-1])
    with pytest.raises(DemoError):
        demos.open(codes[0])


def test_a_code_can_be_typed_with_dashes_and_small_letters():
    demos = Demos()
    code = demos.create()
    assert demos.developer(f"{code[:4]}-{code[4:8]} {code[8:]}".lower())


REQUEST = {"name": "Fern Cafe", "project_name": "Cafe website", "project_type": "website",
           "original_request": "We need a modern website for our cafe soon."}


def test_a_client_writes_their_own_request(login, developer):
    new = login(developer, "/clients", {"name": "New", "contact": "Jo", "project_name": "New"}).json()
    assert login(new["code"], "/my-project").json()["can_write"] is True
    view = login(new["code"], "/my-project/request", REQUEST).json()
    assert (view["request"], view["name"], view["can_write"]) == (REQUEST["original_request"], "Fern Cafe", True)
    record = login(developer, f"/clients/{new['id']}").json()
    assert (record["name"], record["started"], record["changed_by"]) == ("Fern Cafe", False, "client")

    started = login(developer, f"/clients/{new['id']}/project", {"version": record["version"], "project": record["project"]}).json()
    assert started["started"] is True
    refused = login(new["code"], "/my-project/request", {**REQUEST, "original_request": "Something else entirely"})
    assert refused.status_code == 409
    assert login(new["code"], "/my-project").json()["request"] == REQUEST["original_request"]


@pytest.mark.parametrize("change", [{"original_request": "short"}, {"original_request": "x" * 6001}, {"name": " "}, {"project_type": "app"}])
def test_a_request_we_cannot_use_is_refused(login, developer, change):
    new = login(developer, "/clients", {"name": "New", "contact": "Jo", "project_name": "New"}).json()
    assert login(new["code"], "/my-project/request", {**REQUEST, **change}).status_code == 422
    assert login(new["code"], "/my-project").json()["request"] == ""


def test_only_a_client_can_write_a_request(login, developer, clients):
    assert login(developer, "/my-project/request", REQUEST).status_code == 403
    assert login(clients["Sunrise Bakery"]["code"], "/my-project/request", REQUEST).status_code == 409
