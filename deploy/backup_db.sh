#!/usr/bin/env bash
# Script sao lưu CSDL MySQL hằng ngày cho THREEYOGA (QW-102)
# Cronjob gợi ý (02:00 sáng mỗi ngày):
#   0 2 * * * /usr/local/bin/backup_threeyoga_db.sh >> /var/log/threeyoga-backup.log 2>&1

set -euo pipefail

ENV_FILE="${ENV_FILE:-/var/www/threeyoga/backend/.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/threeyoga}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [ -f "$ENV_FILE" ]; then
    while IFS='=' read -r k v; do
        k="$(echo "$k" | tr -d ' \r')"
        v="$(echo "$v" | sed -e 's/\r$//' -e 's/^["'\'']//' -e 's/["'\'']$//')"
        case "$k" in
            DB_HOST|DB_PORT|DB_NAME|DB_USER|DB_PASS)
                export "$k=$v"
                ;;
        esac
    done < <(grep -E '^(DB_HOST|DB_PORT|DB_NAME|DB_USER|DB_PASS)=' "$ENV_FILE" || true)
fi

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-threeyoga_db}"
DB_USER="${DB_USER:-root}"
DB_PASS="${DB_PASS:-}"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TIMESTAMP="$(date +%Y-%m-%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Bắt đầu sao lưu CSDL '${DB_NAME}' -> ${OUT_FILE}"

MYSQL_PWD="$DB_PASS" mysqldump \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --user="$DB_USER" \
    --no-tablespaces \
    --single-transaction \
    --routines \
    --triggers \
    --default-character-set=utf8mb4 \
    "$DB_NAME" | gzip -9 > "$OUT_FILE"

if [ ! -s "$OUT_FILE" ]; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] LỖI: File sao lưu rỗng!" >&2
    rm -f "$OUT_FILE"
    exit 1
fi

SIZE="$(du -h "$OUT_FILE" | cut -f1)"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Sao lưu thành công (${SIZE}): ${OUT_FILE}"

# Tự động xóa bản sao lưu cũ quá RETENTION_DAYS ngày
find "$BACKUP_DIR" -type f -name "${DB_NAME}_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Đã dọn các bản sao lưu cũ hơn ${RETENTION_DAYS} ngày."
