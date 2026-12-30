@echo off
setlocal
pushd "%~dp0" || exit /b 1
node -e "process.exit(Number(process.versions.node.split('.')[0] !== '24'))" || goto missing
where npm.cmd >nul 2>&1 || goto missing
if not exist node_modules\vite\bin\vite.js (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
call npm.cmd run dev -- --host 127.0.0.1 --open
if errorlevel 1 goto failed
popd
exit /b 0
:missing
echo Install Node.js 24 with npm first. Recommended version 24.15.0.
:failed
popd
pause
exit /b 1
