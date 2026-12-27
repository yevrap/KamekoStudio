#!/bin/bash
# cloud-setup.sh — gets a fresh Claude Code cloud session ready to run the
# checks: npm test, smoke, e2e and studio:check.
#
# Runs at SessionStart, only in cloud sessions (CLAUDE_CODE_REMOTE=true); local
# sessions are untouched. Safe to run again, and it never fails the session:
#   1. Full git history and tags — the clone starts shallow, and studio:check
#      compares against older commits and the studio-iteration-* tags.
#   2. node_modules — puppeteer-core, for smoke, e2e and the browser tests.
# The container already provides Node 22, Chrome and CHROME_PATH.
# The studio's River Run fork also needs cdnjs.cloudflare.com in the environment's
# allowed domains, because it loads three.js and Tone.js from it.

[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

problems=0
warn() { echo "[cloud-setup] $1"; problems=1; }

if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then
  git fetch --unshallow --tags --quiet origin >/dev/null 2>&1 \
    || warn "couldn't fetch the full git history; studio:check may fail. Run: git fetch --unshallow --tags origin"
fi

if [ ! -d node_modules/puppeteer-core ]; then
  npm ci --no-audit --no-fund --loglevel=error >/dev/null 2>&1 \
    || warn "npm ci failed; smoke, e2e and the browser tests need it. Run: npm ci"
fi

[ "$problems" -eq 0 ] && echo "[cloud-setup] Ready: npm test, npm run smoke, npm run e2e."
exit 0
