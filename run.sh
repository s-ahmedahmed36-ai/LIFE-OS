#!/usr/bin/env bash
# LIFE OS - start the app on macOS or Linux with one command.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d .venv ]; then
  echo "First run: creating the Python environment..."
  python3 -m venv .venv
  ./.venv/bin/pip install --upgrade pip
  ./.venv/bin/pip install -r backend/requirements.txt
fi

if [ ! -f frontend/dist/index.html ]; then
  echo "Building the interface..."
  (cd frontend && npm install && npm run build)
fi

echo "LIFE OS is starting at http://127.0.0.1:8000  (Ctrl+C to stop)"
cd backend
exec ../.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
