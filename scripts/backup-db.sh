#!/usr/bin/env bash
# =====================================================================
# نسخة احتياطية + استرجاع لـ Prisma Postgres
# =====================================================================
#
# ليه السكربت ده موجود:
#   خطة Prisma المجانية مفيهاش نسخ احتياطي ولا Point-in-Time Recovery.
#   يعني "حذف كل الطلبات" أو DROP TABLE = ضياع نهائي، مفيش رجوع.
#   Vercel serverless مش مكان مناسب للنسخ (‏/tmp بيتمسح)، فالسكربت
#   ده بيتشغل من جهازك أو من أي cron، وبيحفظ في مكان انت تختاره.
#
# الاستخدام:
#   export DATABASE_URL_DIRECT='postgres://...db.prisma.io:5432/postgres?sslmode=require'
#   ./scripts/backup-db.sh                      # نسخة
#   ./scripts/backup-db.sh --restore FILE.gz    # استرجاع (بيسأل قبل)
#   BACKUP_DIR=/path/to/safe ./scripts/backup-db.sh
#
# المبدأ: النسخة اللي متأكدش إنها سليمة أسوأ من مفيش نسخة، لأنها
# بتدّي إحساس زائف بالأمان. السكربت بيرفض أي ملف ناقص الجداول.
# =====================================================================
set -euo pipefail

: "${DATABASE_URL_DIRECT:?لازم تحدد DATABASE_URL_DIRECT (العنوان المباشر مش الـpooled)}"

OUT_DIR="${BACKUP_DIR:-backups}"
PREFIX="happy-farm"
KEEP=14

verify_dump() {
  local file="$1"
  [ -s "$file" ] || { echo "✗ الملف فاضي" >&2; return 1; }

  local tables
  tables=$(gzip -dc "$file" | grep -c 'CREATE TABLE')
  [ "$tables" -ge 2 ] || {
    echo "✗ فيه $tables جدول بس (المتوقع ٢ على الأقل)" >&2
    return 1
  }

  # الجداول بأسمائها — عشان نسخة من مشروع تاني تتفضح
  gzip -dc "$file" | grep -q 'CREATE TABLE public.orders' || {
    echo "✗ جدول orders مش موجود في النسخة" >&2
    return 1
  }
  gzip -dc "$file" | grep -q 'CREATE TABLE public.product_overrides' || {
    echo "✗ جدول product_overrides مش موجود في النسخة" >&2
    return 1
  }
  return 0
}

case "${1:-}" in
  --restore)
    FILE="${2:?استخدم: $0 --restore backups/happy-farm-XXXX.sql.gz}"
    verify_dump "$FILE" || exit 1
    echo "الملف سليم: $FILE"
    echo ""
    echo "⚠  الاسترجاع بيمسح كل البيانات الحالية ويستبدلها باللي في النسخة."
    echo "   لو مش متأكد، اعمل نسخة من الوضع الحالي الأول:"
    echo "     ./scripts/backup-db.sh"
    echo ""
    read -r -p "اكتب RESTORE للتأكيد: " answer
    [ "$answer" = "RESTORE" ] || { echo "اتلغى."; exit 1; }
    gzip -dc "$FILE" | psql "$DATABASE_URL_DIRECT" -v ON_ERROR_STOP=1
    echo "✓ تم الاسترجاع"
    exit 0
    ;;
  --verify)
    FILE="${2:?استخدم: $0 --verify backups/...sql.gz}"
    verify_dump "$FILE" && echo "✓ النسخة سليمة: $FILE"
    exit $?
    ;;
esac

# ---------- نسخة جديدة ----------
mkdir -p "$OUT_DIR"
STAMP=$(date +%Y%m%d-%H%M)
FILE="$OUT_DIR/$PREFIX-$STAMP.sql.gz"

# --clean --if-exists: الاسترجاع على نفس الداتابيز بيرمي الجداول القديمة
# الأول. من غيرهم pg_dump بيكتب CREATE TABLE بلا IF NOT EXISTS، فكل
# استرجاع بيفشل بـ"relation already exists" — يعني النسخة موجودة ومش
# قابلة للاستخدام، وده أسوأ من مفيش نسخة.
pg_dump "$DATABASE_URL_DIRECT" --no-owner --no-acl --clean --if-exists | gzip > "$FILE"

verify_dump "$FILE" || { rm -f "$FILE"; echo "✗ النسخة اتمسحت لأنها فاشلة" >&2; exit 1; }

# pg_dump بيصدّر البيانات في بلوكات COPY ... FROM stdin، مش INSERT،
# فعدّ السطور جوه البلوكات هو الرقم الصح. العدّاد القديم كان بيقول ٠
# حتى لما يكون فيه بيانات — رقم غلط بيوهم إن النسخة فاضية.
ROWS=$(gzip -dc "$FILE" | awk '
  /^COPY .* FROM stdin;$/ { inside = 1; next }
  /^\\\.$/              { inside = 0; next }
  inside                  { rows++ }
  END                     { print rows + 0 }
')
SIZE=$(du -h "$FILE" | cut -f1)
echo "✓ نسخة سليمة: $FILE ($SIZE · $ROWS سطر بيانات · $(gzip -dc "$FILE" | grep -c 'CREATE TABLE') جدول)"

# ---------- احتفظ بآخر ١٤ ----------
ls -1t "$OUT_DIR/$PREFIX"-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  rm -f "$old"
  echo "  اتمسحت نسخة قديمة: $(basename "$old")"
done
