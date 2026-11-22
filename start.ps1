# LearnTAE Startup Script (PowerShell)
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  Démarrage de la plateforme LearnTAE (IA & Adaptative)" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

# 1. Check Ollama
try {
    $res = Invoke-RestMethod -Uri "http://localhost:11434/api/tags" -ErrorAction Stop
    Write-Host "[OK] Serveur Ollama actif." -ForegroundColor Green
} catch {
    Write-Host "[INFO] Lancement de l'instance Ollama..." -ForegroundColor Yellow
    Start-Process "ollama" -ArgumentList "serve" -WindowStyle Hidden
    Start-Sleep -Seconds 2
}

# 2. Start Backend FastAPI
Write-Host "[...] Lancement du Backend FastAPI (port 8000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; python run.py"

# 3. Start Frontend React Vite
Write-Host "[...] Lancement du Frontend React (port 3000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev"

Write-Host "========================================================" -ForegroundColor Green
Write-Host "  LearnTAE est accessible :" -ForegroundColor Green
Write-Host "  -> Application Web : http://localhost:3000" -ForegroundColor White
Write-Host "  -> Documentation API : http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "========================================================" -ForegroundColor Green
