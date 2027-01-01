"""The web server: the API under /api, and the built React app for everything else."""

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .config import Settings, load_settings

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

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


def create_app(settings: Settings | None = None, dist: Path = FRONTEND_DIST) -> FastAPI:
    """Build the app. Tests pass their own settings and folder."""
    settings = settings or load_settings()
    # The automatic docs pages load scripts from another site, which our
    # security headers block, so they are turned off.
    app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None)

    @app.middleware("http")
    async def add_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        if request.url.path.startswith("/api/"):
            # API answers contain client text, so nothing may keep a copy.
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health")
    def health() -> Health:
        """Says whether AI is set up, but never which key is used."""
        return Health(status="ok", ai_configured=settings.ai_configured)

    @app.api_route("/api/{path:path}", methods=["GET", "POST"], include_in_schema=False)
    def unknown_api(path: str):
        # Without this, the static files below would answer unknown API addresses.
        raise HTTPException(status_code=404, detail="This API address does not exist.")

    # The folder is absent until `npm run build` has run. The API still works then.
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")

    return app


app = create_app()
