@echo off
title LearnTAE - Plateforme d'Apprentissage Adaptatif
echo ========================================================
echo   Demarrage de la plateforme LearnTAE avec Ollama IA
echo ========================================================
echo.

echo Verification d'Ollama...
curl -s http://localhost:11434/api/tags >nul 2>&1
if %errorlevel% neq 0 (
    echo [ATTENTION] Ollama ne semble pas demarre sur le port 11434.
    echo Demarrage en cours d'Ollama...
    start "" ollama serve
) else (
    echo [OK] Ollama est actif.
)

echo.
echo Lancement du Backend FastAPI sur http://127.0.0.1:8000 ...
start "LearnTAE Backend (FastAPI)" cmd /k "cd /d %~dp0backend && python run.py"

echo Lancement du Frontend React sur http://localhost:3000 ...
start "LearnTAE Frontend (React Vite)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ========================================================
echo   LearnTAE est en cours d'execution !
echo   - Frontend : http://localhost:3000
echo   - Backend API Docs : http://127.0.0.1:8000/docs
echo ========================================================
pause
