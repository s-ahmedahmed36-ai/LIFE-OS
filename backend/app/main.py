"""The FastAPI application.

In production this one service does two jobs: it answers /api/*, and it serves
the built React app for every other path. One URL, one deploy, no CORS.
"""
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import admin, ai, analytics, auth, demo, events, finance, goals, habits, notifications, tasks, users
from app.config import settings
from app.database.base import engine
from app.database.migrations import ensure_schema
from app import models  # noqa: F401 - imported so the tables are registered

BACKEND_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.environment == "production" and settings.jwt_secret == "dev-only-secret-change-me":
        raise RuntimeError("JWT_SECRET must be set in production")
    # Alembic owns the schema; see app/database/migrations.py for why.
    ensure_schema()
    yield


app = FastAPI(
    title="LIFE OS API",
    description="Your Life, Organized. Accounts, planner, finance, habits, goals, analytics and a grounded assistant.",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


for router in (
    auth.router,
    users.router,
    tasks.router,
    events.router,
    finance.router,
    habits.router,
    goals.router,
    analytics.router,
    ai.router,
    demo.router,
    admin.router,
    notifications.router,
):
    app.include_router(router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
        "database": "postgres" if settings.is_postgres else "sqlite",
    }


# ------------------------------------------------------------------ static SPA
if FRONTEND_DIST.exists():
    assets = FRONTEND_DIST / "assets"
    if assets.exists():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            return JSONResponse({"detail": "Not found"}, status_code=404)
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
