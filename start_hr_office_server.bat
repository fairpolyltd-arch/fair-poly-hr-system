@echo off
title Fair Poly Ltd. - Local HR Server & Auto Cloud Sync
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%LOCALAPPDATA%\Programs\Git\cmd;%LOCALAPPDATA%\Programs\gh\bin;%PATH%"
echo ===============================================================
echo   FAIR POLY LTD. - Local HR System + ZKTeco + Cloud Auto-Sync
echo   URL: http://127.0.0.1:5050
echo   Keep this window open for automatic ZKTeco ^& Render sync!
echo ===============================================================
start "" http://127.0.0.1:5050
python -c "import app; app.app.run(host='127.0.0.1', port=5050, debug=False)"
pause
