#!/usr/bin/env bash
# نسخة احتياطية دورية من Prisma Postgres.
# الخطة المجانية ملهاش نسخ احتياطي — السكربت ده هو شبكة الأمان.
# الاستخدام: DATABASE_URL_DIRECT='postgres://...' ./scripts/backup-db.sh
set -euo pipefail
: "${DATABASE_URL_DIRECT:?لازم تحدد DATABASE_URL_DIRECT (العنوان المباشر مش الـpooled)}"
STAMP=$(date +%Y%m%d-%H%M)
OUT_DIR="${BACKUP_DIR:-backups}"
mkdir -p "$OUT_DIR"
FILE="$OUT_DIR/happy-farm-$STAMP.sql.gz"

pg_dump "$DATABASE_URL_DIRECT" --no-owner --no-acl | gzip > "$FILE"

# فحص إن الملف مش فاضي — نسخة فاضية أسوأ من مفيش نسخة
if [ ! -s "$FILE" ] || [ "$(gzip -dc "$FILE" | grep -c 'CREATE TABLE')" -lt 2 ]; then
  echo "✗ النسخة فاشلة: الملف فاضي أو ناقص الجداول" >&2
  exit 1
fi

echo "✓ نسخة سليمة: $FILE ($(du -h "$FILE" | cut -f1))"

# احتفظ بآخر ١٤ نسخة بس
ls -1t "$OUT_DIR"/happy-farm-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm -f
