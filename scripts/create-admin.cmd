@echo off
rem Creates a website admin login, or resets its password. Double-click this file.
cd /d "%~dp0.."
where node >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org and try again. & pause & exit /b 1)
node scripts\create-admin.mjs %*
echo.
pause
