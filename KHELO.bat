@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
if not exist dist call npm run build
echo.
echo  PC: browser apne aap khulega.
echo  Phone: neeche "Network" wala link phone ke Chrome mein kholo (dono same Wi-Fi par).
echo  Band karne ke liye yeh window band kar do.
echo.
call npx vite preview --host --open
pause
