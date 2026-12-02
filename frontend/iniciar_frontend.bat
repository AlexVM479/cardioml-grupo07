@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === CardioML - frontend (Next.js) ===
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instala la version LTS desde https://nodejs.org/
  pause
  exit /b 1
)
if not exist ".env.local" copy ".env.example" ".env.local" >nul
if not exist "node_modules" (
  echo Instalando dependencias, la primera vez tarda un poco...
  call npm install
  if errorlevel 1 (
    echo No se pudieron instalar las dependencias.
    pause
    exit /b 1
  )
)
echo.
echo Abre http://localhost:3000 en el navegador. Deja esta ventana abierta.
echo Recuerda encender tambien el backend: backend\iniciar_backend.bat
echo.
call npm run dev
pause
