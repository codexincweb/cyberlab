#!/usr/bin/env bash
# One command to publish: bash push.sh "what changed"
# Checks nothing secret is included, commits, pushes to GitHub. Vercel then redeploys by itself.
cd "$(dirname "$0")" || exit 1
MSG="${1:-Update CyberLab}"

if [ ! -d .git ]; then
  echo "This folder is not a git repo yet. Run once:"
  echo "  git init -b main && git remote add origin https://github.com/codexincweb/cyberlab.git"
  exit 1
fi
if ! git remote get-url origin >/dev/null 2>&1; then
  git remote add origin https://github.com/codexincweb/cyberlab.git
fi

if command -v node >/dev/null 2>&1; then
  echo "Running tests..."
  node tests/logic.test.mjs | tail -n 1 | grep -q "passed" || { echo "Tests failed, not pushing."; exit 1; }
fi

git add -A
if git ls-files --error-unmatch .env >/dev/null 2>&1; then
  echo "STOP: .env is tracked by git. Run: git rm --cached .env  and try again."; exit 1
fi
if git diff --cached --name-only | grep -Eq '(^|/)\.env$'; then
  echo "STOP: .env is staged. Run: git reset .env  and try again."; exit 1
fi

if git diff --cached --quiet; then
  echo "Nothing new to commit."
else
  git commit -m "$MSG" >/dev/null && echo "Committed: $MSG"
fi
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
git push -u origin "$BRANCH" && echo "Pushed. Vercel will redeploy in a minute: https://vercel.com/dashboard"
