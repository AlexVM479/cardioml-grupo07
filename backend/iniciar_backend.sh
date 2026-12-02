#!/usr/bin/env bash
# CardioML - backend (FastAPI). Uso: ./iniciar_backend.sh
set -e
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  echo "Creando el entorno virtual .venv ..."
  for py in python3.13 python3.12 python3.14 python3; do
    if command -v "$py" >/dev/null 2>&1; then "$py" -m venv .venv && break; fi
  done
fi
.venv/bin/python -c "import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)" || {
  echo "Se necesita Python 3.12 o superior. Borra .venv e instala una versión compatible."; exit 1; }
echo "Instalando dependencias (la primera vez tarda unos minutos)..."
.venv/bin/python -m pip install --disable-pip-version-check -q -r requirements.txt
echo
echo "API lista en http://localhost:8000   (documentación: http://localhost:8000/docs)"
echo "Para detenerla pulsa Ctrl+C."
exec .venv/bin/python -m uvicorn main:app --reload --port 8000
