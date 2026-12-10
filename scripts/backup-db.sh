#!/usr/bin/env bash
# Daily Postgres backup with 14-day rotation. Cron example (2:30 AM daily):
#   30 2 * * * /opt/gym-saas/scripts/backup-db.sh >> /var/log/gym-backup.log 2>&1
set -euo pipefail
BACKUP_DIR="${BACKUP_DIR:-/opt/gym-saas/backups}"
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%F-%H%M)
# Dump from the running db container (works for docker-compose.prod.yml).
docker compose -f "$(dirname "$0")/../docker-compose.prod.yml" exec -T db \
  pg_dump -U "${POSTGRES_USER:-gymsaas}" "${POSTGRES_DB:-gymsaas}" | gzip > "$BACKUP_DIR/gymsaas-$STAMP.sql.gz"
# Rotate: delete backups older than 14 days.
find "$BACKUP_DIR" -name "gymsaas-*.sql.gz" -mtime +14 -delete
echo "Backup written: $BACKUP_DIR/gymsaas-$STAMP.sql.gz"
# Restore test:  gunzip -c backups/gymsaas-YYYY-MM-DD-HHMM.sql.gz | docker compose -f docker-compose.prod.yml exec -T db psql -U gymsaas gymsaas
