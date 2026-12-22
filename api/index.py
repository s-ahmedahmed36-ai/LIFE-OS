"""Vercel entrypoint.

Vercel's Python runtime serves an ASGI callable exposed as `app`. The real
application lives in backend/app, so this file only makes that importable and
re-exports it. Nothing else belongs here.
"""
import os
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO_ROOT, "backend"))

from app.main import app  # noqa: E402,F401  (re-exported for Vercel)
