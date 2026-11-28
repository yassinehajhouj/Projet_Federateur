@echo off
REM Double-clic pour lancer LearnTEA. Arguments possibles : -Stop, -Reset, -Logs ai, -AdminEmail vous@mail.com
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run.ps1" %*
pause
