@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 2
if "%~1"=="" (
  echo Save one JSON per station in the same folder and drag that folder here.
  pause
  popd
  exit /b 2
)
set "output=%TEMP%\vega-report-%RANDOM%-%RANDOM%.html"
"vega-report.exe" --format html --output "%output%" --folder "%~f1"
if errorlevel 1 goto :done
start "" "%output%"
:done
set "result=%errorlevel%"
echo.
pause
popd
exit /b %result%
