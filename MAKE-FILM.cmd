@echo off
rem Double-click to make the film. Finished shots are kept, so it can be closed and started again.
(
cd /d "%~dp0"
title Making the film
if not exist node_modules\playwright-core if not exist node_modules\playwright call npm i --no-save playwright-core ffmpeg-static
if not exist node_modules\ffmpeg-static call npm i --no-save playwright-core ffmpeg-static
node tools\film\make.mjs
echo.
pause
exit /b
)
