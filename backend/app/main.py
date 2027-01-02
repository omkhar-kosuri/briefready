"""The web server: the API under /api, and the built React app for everything else."""

from pathlib import Path

from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .ai_use import AIUse, OneRequest
from .assistant import ChatAnswer, ChatInput, answer
from .analyse import Analysis, analyse
from .by_rules import find_by_rules
from .brief import Brief, build_brief
from .checklist import ChecklistItem, all_checklists
from .clear_message import ClearMessage, clear_message
from .config import Settings, load_settings
from .demo import DemoError, Demos
from .demo_api import demo_routes
from .llm import make_extractor
from .llm.base import AIError, Extractor
from .mistakes import find_mistakes
from .models import MAX_NOTES, MAX_REQUEST, MIN_REQUEST, Model, Project, ShortText
from .questions import ask_next
from .rate_limit import RateLimiter
from .replies import MAX_REPLY, ReplyPreview, preview_reply, show_result
from .reply_codes import ReplyError
from .suggest_checks import suggest_checks
from .vague_words import VagueWord, vague_words
from .verify import check_points

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

# Far more than a full project needs, but small enough to refuse abuse.
MAX_BODY_BYTES = 500_000

# AI calls cost money: a limit for each visitor, and one for everybody together.
CALLS_PER_MINUTE = 20  # people at one event often share one address
CALLS_PER_DAY = 200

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
    ai_name: str  # who reads the text, for example "Claude by Anthropic"
    ai_warning: str  # what users must know before they use this AI
    ai_calls_today: int
    ai_calls_limit: int
    second_ai: str  # "ready", or which setting is missing. Never a value


class ReplyInput(Model):
    project: Project
    reply: Annotated[str, Field(min_length=1, max_length=MAX_REPLY)]
    point_id: ShortText = ""  # for a normal sentence: the point that the user chose


class TextInput(Model):
    text: Annotated[str, Field(max_length=MAX_REQUEST)]


def explain_bad_input(error: RequestValidationError) -> str:
    """A friendly message. It never repeats what was sent, because that is client text."""
    fields = {str(part) for problem in error.errors() for part in problem["loc"]}
    if "original_request" in fields:
        return f"The request must have between {MIN_REQUEST} and {MAX_REQUEST:,} characters."
    if "reply" in fields:
        return f"The reply must have between 1 and {MAX_REPLY:,} characters."
    if "messages" in fields:
        return "Your message must have between 1 and 2,000 characters."
    if "user_notes" in fields:
        return f"The notes can have up to {MAX_NOTES:,} characters."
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


def visitor(request: Request) -> str:
    """The visitor's address. Behind a hosting service it arrives in a header.

    The header can be faked, which is why there is also a limit for everybody together.
    """
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return forwarded[:64] or (request.client.host if request.client else "unknown")


def create_app(
    settings: Settings | None = None,
    dist: Path = FRONTEND_DIST,
    extractor: Extractor | None = None,
    second: Extractor | None = None,
) -> FastAPI:
    """Build the app. Tests pass their own settings, folder and fixed AI answers."""
    settings = settings or load_settings()
    services = [extractor or make_extractor(settings), second or make_extractor(settings.second())]
    ai = AIUse([service for service in services if service], CALLS_PER_DAY)
    per_visitor = RateLimiter(CALLS_PER_MINUTE, seconds=60)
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
        else:
            # Ask before using a kept copy. An old page would look for files that a new
            # version has replaced, and stay blank.
            response.headers["Cache-Control"] = "no-cache"
        return response

    @app.get("/api/health")
    def health() -> Health:
        """Says whether AI is set up, but never which key is used."""
        return Health(
            status="ok",
            ai_configured=bool(ai.services),
            ai_name=ai.name,
            ai_warning=ai.warning,
            ai_calls_today=ai.count.used(),
            ai_calls_limit=ai.count.limit,
            second_ai="ready" if services[1] else settings.second_problem(),
        )

    @app.exception_handler(RequestValidationError)
    async def bad_input(_: Request, error: RequestValidationError):
        return JSONResponse({"detail": explain_bad_input(error)}, status_code=422)

    @app.exception_handler(ReplyError)
    async def bad_reply(_: Request, error: ReplyError):
        return JSONResponse({"detail": str(error)}, status_code=422)

    @app.exception_handler(AIError)
    async def ai_failed(_: Request, error: AIError):
        return JSONResponse({"detail": str(error)}, status_code=503)

    @app.exception_handler(DemoError)
    async def demo_problem(_: Request, error: DemoError):
        return JSONResponse({"detail": str(error)}, status_code=error.status)

    # Only the connected demo keeps projects on the server, in memory.
    app.include_router(demo_routes(Demos(), visitor))

    # Each route below takes the whole project and returns a new one.
    # These routes store no project. Only AI's answers are kept, for a day, in ai_use.py.

    @app.get("/api/checklists")
    def checklists() -> dict[str, list[ChecklistItem]]:
        return all_checklists()

    @app.post("/api/points")
    def points(project: Project) -> Project:
        """Check every point and add the Missing ones."""
        return check_points(project)

    def allow_ai(request: Request) -> OneRequest:
        """Return the AI, or explain why it cannot be used now."""
        if not ai.services:
            raise AIError("AI is not set up.")
        wait = per_visitor.wait_time(visitor(request))
        if wait:
            raise HTTPException(
                status_code=429,
                detail=f"Too many AI requests. AI is free again in {wait} seconds.",
                headers={"Retry-After": str(wait)},
            )
        return ai.for_one_request()

    def say_who_read(response: Response, used: OneRequest) -> None:
        """The page shows this name. It is empty when no AI was needed."""
        response.headers["X-AI-Read-By"] = used.read_by

    # A plain "def" runs in its own thread, so a slow AI answer does not block other visitors.
    @app.post("/api/analyse")
    def analyse_request(project: Project, request: Request, response: Response) -> Analysis:
        """Let AI find the points, then check them."""
        used = allow_ai(request)
        found = analyse(project, used)
        say_who_read(response, used)
        return found

    @app.post("/api/analyse-by-rules")
    def analyse_by_rules(project: Project) -> Project:
        """Find the points that rules can prove. No AI reads the text."""
        return find_by_rules(project)

    @app.post("/api/done-checks")
    def done_checks(project: Project, request: Request, response: Response) -> Project:
        """Let AI suggest how to test each confirmed item. Nothing is accepted here."""
        used = allow_ai(request)
        suggested = suggest_checks(check_points(project), used)
        say_who_read(response, used)
        return suggested

    @app.post("/api/mistakes")
    def mistakes(project: Project, request: Request, response: Response) -> Project:
        """Let AI look for mistakes. It adds warnings and changes no point."""
        project = check_points(project)
        if project.mistake_check.current:
            return project
        used = allow_ai(request)
        looked = check_points(find_mistakes(project, used))
        say_who_read(response, used)
        return looked

    @app.post("/api/vague-words")
    def vague(data: TextInput) -> list[VagueWord]:
        """Where the vague words stand. Rules only: no AI reads the text, and nothing is kept."""
        return vague_words(data.text)

    @app.post("/api/clear-message")
    def clear(project: Project) -> ClearMessage:
        """The request as a clear message, made from the checked points without AI."""
        return clear_message(check_points(project))

    @app.post("/api/assistant")
    def assistant(data: ChatInput, request: Request, response: Response) -> ChatAnswer:
        """Answer a question in the chat. It changes nothing."""
        project = check_points(data.project) if data.project else None
        used = allow_ai(request)
        reply = answer(data.messages, project, used)
        say_who_read(response, used)
        return reply

    @app.post("/api/questions")
    def questions(project: Project, first: Annotated[str, Query(max_length=300)] = "") -> Project:
        return ask_next(check_points(project), first)

    @app.post("/api/replies/preview")
    def reply_preview(data: ReplyInput) -> ReplyPreview:
        preview = preview_reply(check_points(data.project), data.reply, data.point_id)
        preview.project = check_points(preview.project)
        show_result(preview)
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
        # React shows these pages itself, so a reload must get the same file.
        @app.get("/brief", include_in_schema=False)
        @app.get("/join", include_in_schema=False)
        @app.get("/login", include_in_schema=False)
        @app.get("/client", include_in_schema=False)
        @app.get("/developer", include_in_schema=False)
        @app.get("/developer/{client_id}", include_in_schema=False)
        def page() -> FileResponse:
            return FileResponse(dist / "index.html")

        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")

    return app


app = create_app()
