@echo off
cd /d "%~dp0"
if exist backend\.venv\Scripts\python.exe (
  backend\.venv\Scripts\python.exe tools\start.py
) else (
  echo Run setup.bat first.
)
pause
