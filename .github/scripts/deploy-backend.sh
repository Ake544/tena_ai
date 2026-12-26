#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="${1:?release archive path is required}"
SHA="${2:-unknown}"
COMPOSE=(docker compose -f docker-compose.prod.yml)

echo "Starting backend deployment (${SHA})"

if ! sudo -n true 2>/dev/null; then
  echo "Passwordless sudo is required for ${USER} on the deployment server." >&2
  exit 1
fi

ARCHIVE_FILES="$(tar -tzf "$ARCHIVE")"
if ! grep -q '^backend/docker-compose.prod.yml$' <<< "$ARCHIVE_FILES"; then
  echo "Invalid release archive: docker-compose.prod.yml is missing." >&2
  exit 1
fi
if grep -Eq '(^|/)\.env$|(^|/)\.env\.(local|production|development|test)$|(^|/)certbot(/|$)' <<< "$ARCHIVE_FILES"; then
  echo "Refusing to deploy an archive containing protected .env or certbot files." >&2
  exit 1
fi

trap 'rm -f "$ARCHIVE" "$0"' EXIT

sudo mkdir -p /opt/tena
sudo tar -xzf "$ARCHIVE" -C /opt/tena

cd /opt/tena/backend

sudo "${COMPOSE[@]}" up -d postgres redis
READY=false
for _ in $(seq 1 30); do
  if sudo "${COMPOSE[@]}" exec -T postgres pg_isready -U postgres -d tenachin_ai >/dev/null 2>&1 \
    && sudo "${COMPOSE[@]}" exec -T redis redis-cli ping >/dev/null 2>&1; then
    READY=true
    break
  fi
  sleep 2
done
if [ "$READY" != "true" ]; then
  echo "PostgreSQL and Redis did not become ready." >&2
  exit 1
fi

echo "Rebuilding backend image without cache..."
sudo "${COMPOSE[@]}" build --no-cache backend
echo "Running database migrations..."
sudo "${COMPOSE[@]}" run --rm backend alembic upgrade head
echo "Recreating backend container..."
sudo "${COMPOSE[@]}" up -d --no-build --force-recreate --no-deps backend

sudo "${COMPOSE[@]}" exec -T nginx nginx -t
sudo "${COMPOSE[@]}" exec -T nginx nginx -s reload

HEALTHY=false
for _ in $(seq 1 30); do
  if curl -fsSk https://localhost/health 2>/dev/null | grep -q '"status":"ok"'; then
    HEALTHY=true
    break
  fi
  sleep 2
done
if [ "$HEALTHY" != "true" ]; then
  echo "Backend health check failed. Recent backend logs:" >&2
  sudo "${COMPOSE[@]}" logs --tail=100 backend >&2 || true
  exit 1
fi

echo "Backend deployed successfully (${SHA})."
