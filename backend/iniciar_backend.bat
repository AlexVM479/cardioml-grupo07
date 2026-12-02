@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === CardioML - backend (FastAPI) ===
if not exist ".venv\Scripts\python.exe" (
  echo Creando el entorno virtual .venv ...
  py -3.13 -m venv .venv 2>nul || py -3.12 -m venv .venv 2>nul || py -3.14 -m venv .venv 2>nul || python -m venv .venv
)
if not exist ".venv\Scripts\python.exe" (
  echo No se encontro Python. Instala Python 3.12, 3.13 o 3.14 desde https://www.python.org/downloads/
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)"
if errorlevel 1 (
  echo El entorno usa una version de Python anterior a 3.12. Borra la carpeta .venv e instala Python 3.12 o superior.
  pause
  exit /b 1
)
echo Instalando dependencias (la primera vez tarda unos minutos)...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 (
  echo No se pudieron instalar las dependencias. Revisa tu conexion a internet.
  pause
  exit /b 1
)
echo.
echo API lista en http://localhost:8000   (documentacion: http://localhost:8000/docs)
echo Deja esta ventana abierta. Para detener la API pulsa Ctrl+C.
echo.
".venv\Scripts\python.exe" -m uvicorn main:app --reload --port 8000
pause
