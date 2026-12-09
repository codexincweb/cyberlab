#!/usr/bin/env bash
# One command to test CyberLab locally:  bash start.sh   (optional port: bash start.sh 8123)
cd "$(dirname "$0")" || exit 1
PORT="${1:-8090}"
URL="http://localhost:$PORT/"

if command -v node >/dev/null 2>&1; then
  echo "Running logic tests..."
  node tests/logic.test.mjs | tail -n 1
else
  echo "Node.js is required (https://nodejs.org). Install it, then run this again."; exit 1
fi

if [ ! -f .env ]; then
  echo "Note: no .env file yet, so sign-in will show 'not configured'. Copy .env.example to .env and fill it in."
fi
if [ -f .env ] && [ ! -d node_modules/@neondatabase ]; then
  echo "Installing dependencies (first run only)..."
  npm install --no-audit --no-fund || { echo "npm install failed"; exit 1; }
fi

open_browser() {
  sleep 1.5
  if command -v cmd.exe >/dev/null 2>&1; then cmd.exe /c start "" "$URL" >/dev/null 2>&1
  elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL" >/dev/null 2>&1
  elif command -v open >/dev/null 2>&1; then open "$URL" >/dev/null 2>&1
  fi
}

echo "CyberLab running at $URL  (press Ctrl+C to stop)"
echo "Tip: if you see an old version, hard refresh with Ctrl+Shift+R."
open_browser &
exec node server/dev.mjs "$PORT"
