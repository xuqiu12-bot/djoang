@echo off
pushd "%~dp0"
where py >nul 2>nul
if errorlevel 1 (python serve_phone.py --camera) else (py -3 serve_phone.py --camera)
popd
pause
