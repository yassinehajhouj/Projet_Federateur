@echo off
REM Double-clic : lance LearnTEA sans Docker. Arguments : -Stop, -Reset, -AdminEmail x@y.z -AdminPassword Mdp!
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-local.ps1" %*
pause
