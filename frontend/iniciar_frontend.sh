#!/usr/bin/env bash
# CardioML - frontend (Next.js). Uso: ./iniciar_frontend.sh
set -e
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Instala Node.js (versión LTS) desde https://nodejs.org/"; exit 1; }
[ -f .env.local ] || cp .env.example .env.local
[ -d node_modules ] || npm install
echo
echo "Abre http://localhost:3000 en el navegador. Recuerda encender también el backend."
exec npm run dev
