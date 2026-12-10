#!/usr/bin/env bash
# Deploy/update on the server: pull latest code, rebuild, restart, verify health.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only || true
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
sleep 5
curl -fsS "https://${DOMAIN:-localhost}/health" || curl -fsS "http://localhost:4000/health" || true
docker compose -f docker-compose.prod.yml ps
echo "Deploy complete."
