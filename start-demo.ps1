# One-command launcher for CrowdTwin DIPEX 2027 (Ops Backend + Vision Engine + Frontend)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting CrowdTwin Ops Backend (:4000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm start"

Write-Host "Starting CrowdTwin Vision Engine (:8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\vision-engine'; .\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000"

Write-Host "Starting CrowdTwin Frontend (:5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host ""
Write-Host "All 3 services launched! Open http://localhost:5173/ once Vite prints Ready." -ForegroundColor Green
