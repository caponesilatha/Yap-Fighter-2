@echo off
title YAP FIGHTER — Local Launcher
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js was not found. Opening the live web version instead...
  start "" "https://caponesilatha.github.io/Yap-Fighter-2/"
  exit /b
)
if not exist "node_modules" (
  echo First-time setup: installing dependencies...
  call npm install
)
echo Starting YAP FIGHTER at http://localhost:5173 ...
start "" "http://localhost:5173"
call npm run dev
