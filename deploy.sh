#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

DOMAIN_HOST="${DOMAIN:-localhost}"

echo "[1/4] Pulling latest repository updates..."
if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
  git pull --ff-only
else
  echo "Skipping git pull (no upstream tracking branch configured)."
fi

echo "[2/4] Building production frontend bundle..."
(
  cd frontend
  npm ci
  npm run build
)

echo "[3/4] Starting production containers (backend + Caddy)..."
docker compose up -d --build --remove-orphans

echo "[4/4] Verifying /api/health endpoint..."
SCHEME="https"
CURL_OPTS=(-fsS)
if [ "$DOMAIN_HOST" = "localhost" ] || [ "$DOMAIN_HOST" = "127.0.0.1" ]; then
  SCHEME="http"
fi

for attempt in $(seq 1 15); do
  if curl "${CURL_OPTS[@]}" "${SCHEME}://${DOMAIN_HOST}/api/health" >/dev/null 2>&1; then
    echo "Health check passed: ${SCHEME}://${DOMAIN_HOST}/api/health"
    curl -sS "${SCHEME}://${DOMAIN_HOST}/api/health"
    echo ""
    exit 0
  fi
  sleep 2
done

echo "Error: /api/health did not become healthy within 30 seconds." >&2
docker compose logs --tail=50
exit 1
