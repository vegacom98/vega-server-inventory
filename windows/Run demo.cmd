@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 2
set "output=%TEMP%\vega-example-%RANDOM%-%RANDOM%.html"
"vega-report.exe" --format html --output "%output%" --at 2026-12-01T10:00:00Z examples/a.json examples/b.json
if errorlevel 1 goto :done
start "" "%output%"
:done
set "result=%errorlevel%"
echo.
pause
popd
exit /b %result%
