#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-consultahq-postgres}"
DB_NAME="${DB_DATABASE:-consultahq}"
DB_USER="${DB_USERNAME:-consultahq}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$BACKUP_DIR"

DB_BACKUP_FILE="${BACKUP_DIR}/db_${DB_NAME}_${TIMESTAMP}.sql.gz"
STORAGE_BACKUP_FILE="${BACKUP_DIR}/storage_${TIMESTAMP}.tar.gz"

echo "[backup] Dumping PostgreSQL database '${DB_NAME}'..."
docker exec "$POSTGRES_CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$DB_BACKUP_FILE"

echo "[backup] Archiving private application storage (storage/app)..."
tar -czf "$STORAGE_BACKUP_FILE" -C storage app

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days..."
find "$BACKUP_DIR" -type f \( -name "db_*.sql.gz" -o -name "storage_*.tar.gz" \) -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] Done:"
ls -lh "$DB_BACKUP_FILE" "$STORAGE_BACKUP_FILE"
