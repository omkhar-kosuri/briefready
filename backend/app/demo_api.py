"""The API of the connected demo. The sign-in code travels in the Authorization header."""

from collections.abc import Callable
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request

from . import demo
from .demo import ClientRecord, ClientSummary, ClientView, Demo, Demos, GivenAnswers, Me, NewClient, NewRequest, SaveProject
from .demo_samples import DEVELOPER
from .models import Model
from .rate_limit import RateLimiter

NEW_DEMOS_PER_MINUTE = 30


class NewDemo(Model):
    code: str


def read_code(authorization: Annotated[str, Header()] = "") -> str:
    return authorization.removeprefix("Bearer ")[:100]


Code = Annotated[str, Depends(read_code)]


def demo_routes(demos: Demos, visitor: Callable[[Request], str]) -> APIRouter:
    router = APIRouter(prefix="/api/demo")
    limit = RateLimiter(NEW_DEMOS_PER_MINUTE, seconds=60)

    def developer(code: Code) -> Demo:
        return demos.developer(code)

    Developer = Annotated[Demo, Depends(developer)]

    @router.post("")
    def create(request: Request) -> NewDemo:
        if wait := limit.wait_time(visitor(request)):
            raise HTTPException(429, f"Too many new demos. Please try again in {wait} seconds.")
        return NewDemo(code=demos.create())

    @router.get("/me")
    def me(code: Code) -> Me:
        _, client = demos.open(code)
        return Me(role="client", name=client.name) if client else Me(role="developer", name=DEVELOPER)

    @router.post("/delete")
    def delete(code: Code) -> dict[str, bool]:
        demos.delete(code)
        return {"deleted": True}

    @router.get("/clients")
    def clients(own: Developer) -> list[ClientSummary]:
        return [demo.show_summary(client) for client in own.clients]

    @router.post("/clients")
    def add_client(new: NewClient, own: Developer) -> ClientRecord:
        return demo.add_client(own, new)

    @router.get("/clients/{client_id}")
    def client(client_id: str, own: Developer) -> ClientRecord:
        return demo.show_record(demo.find_client(own, client_id))

    @router.post("/clients/{client_id}/project")
    def save_project(client_id: str, data: SaveProject, own: Developer) -> ClientRecord:
        return demo.save_project(own, client_id, data)

    @router.get("/my-project")
    def my_project(code: Code) -> ClientView:
        return demo.show_client(demos.client(code)[1])

    @router.post("/my-project/request")
    def write_request(new: NewRequest, code: Code) -> ClientView:
        return demo.write_request(*demos.client(code), new)

    @router.post("/my-project/answers")
    def answer(given: GivenAnswers, code: Code) -> ClientView:
        return demo.save_answers(*demos.client(code), given)

    return router
