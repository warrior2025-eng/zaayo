# Zaayo local start: backend (FastAPI :8000) + web (Next.js :3000) do alag windows me.
# Chalao:  .\start.ps1
# Agar "running scripts is disabled" aaye to ek baar:  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

$root = $PSScriptRoot
$backend = Join-Path $root "backend"
$web = Join-Path $root "web"

# 1) Backend: venv nahi hai to banao + packages install
if (-not (Test-Path (Join-Path $backend ".venv\Scripts\python.exe"))) {
    Write-Host "Python venv bana rahe hain (pehli baar ~2 min)..." -ForegroundColor Yellow
    Push-Location $backend
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt --disable-pip-version-check
    Pop-Location
}

# 2) Web: node_modules nahi hai to npm install
if (-not (Test-Path (Join-Path $web "node_modules"))) {
    Write-Host "npm install chal raha hai (pehli baar ~2 min)..." -ForegroundColor Yellow
    Push-Location $web
    npm install
    Pop-Location
}

# 3) Dono servers alag windows me
Start-Process powershell -WorkingDirectory $backend -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Zaayo backend :8000'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
Start-Process powershell -WorkingDirectory $web -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Zaayo web :3000'; npm run dev"

Write-Host ""
Write-Host "Zaayo chal raha hai!" -ForegroundColor Green
Write-Host "  Web:     http://localhost:3000"
Write-Host "  API:     http://localhost:8000/docs"
Write-Host "  Shop:    9000000001 / OTP 1234   Customer: 9000000002 / OTP 1234"
Write-Host "Band karne ke liye dono windows band kar do."
