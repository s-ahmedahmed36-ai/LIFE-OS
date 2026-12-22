# LIFE OS - start the app on Windows with one command.
# Right-click this file and choose "Run with PowerShell", or from a terminal:
#   powershell -ExecutionPolicy Bypass -File .\run.ps1
# It sets up a Python environment the first time, then starts the server.

$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot

$python = "python"
try { & $python --version | Out-Null } catch {
  Write-Host "Python is not installed. Install it from python.org (tick 'Add Python to PATH'), then run this again." -ForegroundColor Red
  exit 1
}

if (-not (Test-Path ".venv")) {
  Write-Host "First run: creating the Python environment..." -ForegroundColor Cyan
  & $python -m venv .venv
  & ".\.venv\Scripts\python.exe" -m pip install --upgrade pip
  & ".\.venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
}

if (-not (Test-Path "frontend\dist\index.html")) {
  Write-Host "The interface is not built yet." -ForegroundColor Yellow
  if (Get-Command npm -ErrorAction SilentlyContinue) {
    Write-Host "Building it with npm..." -ForegroundColor Cyan
    Push-Location frontend
    npm install
    npm run build
    Pop-Location
  } else {
    Write-Host "Node.js is not installed, so the interface cannot be built here." -ForegroundColor Red
    Write-Host "Install Node.js from nodejs.org, then run this file again." -ForegroundColor Red
    exit 1
  }
}

Write-Host ""
Write-Host "  LIFE OS is starting at http://127.0.0.1:8000" -ForegroundColor Green
Write-Host "  Press Ctrl+C to stop it." -ForegroundColor DarkGray
Write-Host ""

Start-Process "http://127.0.0.1:8000"
Push-Location backend
& "..\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
