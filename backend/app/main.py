"""The web server: the API under /api, and the built React app for everything else."""

from pathlib import Path

from typing import Annotated

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .brief import Brief, build_brief
from .checklist import ChecklistItem, all_checklists
from .config import Settings, load_settings
from .models import MAX_REQUEST, MIN_REQUEST, Model, Project
from .questions import ask_next
from .replies import MAX_REPLY, ReplyError, ReplyPreview, preview_reply
from .verify import check_points

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

# Far more than a full project needs, but small enough to refuse abuse.
MAX_BODY_BYTES = 500_000

# The browser may only load files from our own site. This limits the damage if
# text pasted by a user were ever treated as code by mistake.
SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; base-uri 'none'; form-action 'self'; "
        "frame-ancestors 'none'; object-src 'none'"
    ),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
}


class Health(BaseModel):
    status: str
    ai_configured: bool


class ReplyInput(Model):
    project: Project
    reply: Annotated[str, Field(min_length=1, max_length=MAX_REPLY)]


def explain_bad_input(error: RequestValidationError) -> str:
    """A friendly message. It never repeats what was sent, because that is client text."""
    fields = {str(part) for problem in error.errors() for part in problem["loc"]}
    if "original_request" in fields:
        return f"The request must have between {MIN_REQUEST} and {MAX_REQUEST:,} characters."
    if "reply" in fields:
        return f"The reply must have between 1 and {MAX_REPLY:,} characters."
    return "Something in this project could not be read. Please check what you entered."


def body_problem(request: Request) -> JSONResponse | None:
    """Refuse a body that is too large before reading it."""
    if request.method != "POST":
        return None
    length = request.headers.get("content-length", "")
    if not length.isdecimal():
        return JSONResponse({"detail": "The size of the data is missing."}, status_code=411)
    if int(length) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "This is too much data."}, status_code=413)
    return None


def create_app(settings: Settings | None = None, dist: Path = FRONTEND_DIST) -> FastAPI:
    """Build the app. Tests pass their own settings and folder."""
    settings = settings or load_settings()
    # The automatic docs pages load scripts from another site, which our
    # security headers block, so they are turned off.
    app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None)

    @app.middleware("http")
    async def add_headers(request: Request, call_next):
        response = body_problem(request) or await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        if request.url.path.startswith("/api/"):
            # API answers contain client text, so nothing may keep a copy.
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health")
    def health() -> Health:
        """Says whether AI is set up, but never which key is used."""
        return Health(status="ok", ai_configured=settings.ai_configured)

    @app.exception_handler(RequestValidationError)
    async def bad_input(_: Request, error: RequestValidationError):
        return JSONResponse({"detail": explain_bad_input(error)}, status_code=422)

    @app.exception_handler(ReplyError)
    async def bad_reply(_: Request, error: ReplyError):
        return JSONResponse({"detail": str(error)}, status_code=422)

    # Each route below takes the whole project and returns a new one.
    # Nothing is stored on the server between calls.

    @app.get("/api/checklists")
    def checklists() -> dict[str, list[ChecklistItem]]:
        return all_checklists()

    @app.post("/api/points")
    def points(project: Project) -> Project:
        """Check every point and add the Missing ones."""
        return check_points(project)

    @app.post("/api/questions")
    def questions(project: Project) -> Project:
        return ask_next(check_points(project))

    @app.post("/api/replies/preview")
    def reply_preview(data: ReplyInput) -> ReplyPreview:
        preview = preview_reply(check_points(data.project), data.reply)
        preview.project = check_points(preview.project)
        return preview

    @app.post("/api/brief")
    def brief(project: Project) -> Brief:
        return build_brief(check_points(project))

    @app.api_route("/api/{path:path}", methods=["GET", "POST"], include_in_schema=False)
    def unknown_api(path: str):
        # Without this, the static files below would answer unknown API addresses.
        raise HTTPException(status_code=404, detail="This API address does not exist.")

    # The folder is absent until `npm run build` has run. The API still works then.
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")

    return app


app = create_app()
