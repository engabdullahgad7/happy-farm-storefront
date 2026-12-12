/**
 * مشغّل الترحيلات.
 *
 * الفكرة كلها في سؤال واحد قبل أي تنفيذ: `schema_migrations` بتقول إيه
 * اللي اتطبّق فعلًا على الداتابيز دي؟ الباقي بس هو اللي بيتنفّذ، بالترتيب،
 * وكل ترحيل في معاملة لوحده — فلو رقم ٤ فشل، ١ و٢ و٣ بيفضلوا مطبّقين
 * ومسجّلين، ومحاولة تانية بتكمّل من ٤.
 *
 * ليه ده مهم: `CREATE TABLE IF NOT EXISTS` لوحدها بتخلي الداتابيز
 * تتقدّم بصمت — مش عارف أنهي تغيير وصل وأنهي لأ. الاسم المسجّل هنا
 * هو اللي بيفرق.
 */
import { MIGRATIONS, type Migration } from "./schema";

type QueryFn = <T>(sql: string, params?: unknown[]) => Promise<T[]>;

export interface MigrationResult {
  version: number;
  name: string;
  applied: boolean;
  error?: string;
}

export async function runMigrations(
  query: QueryFn,
  options: { verbose?: boolean } = {}
): Promise<MigrationResult[]> {
  // جدول السجل نفسه لازم يتعمل الأول، ومن غير رقم — هو الأساس.
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version    integer     PRIMARY KEY,
      name       text        NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const appliedRows = await query<{ version: number }>(
    `SELECT version FROM schema_migrations`
  );
  const done = new Set(appliedRows.map((r) => r.version));

  const results: MigrationResult[] = [];

  // الترتيب بالرقم مش بترتيب الكتابة في الملف.
  //
  // ده مش تفصيلة: الترحيل ٧ بيعدّل جدول أنشأه الترحيل ٦. لو اتكتب قبل
  // ٦ في المصفوفة (وده اللي حصل فعلًا)، بينفّذ الأول وبيفشل بـ
  // "relation does not exist". الاعتماد على ترتيب الكتابة هشّ — رقم
  // الترحيل هو العقد.
  const ordered = [...MIGRATIONS].sort((a, b) => a.version - b.version);

  for (const migration of ordered) {
    if (done.has(migration.version)) {
      results.push({ ...label(migration), applied: false });
      continue;
    }

    try {
      // كل ترحيل في معاملة واحدة: إما يتطبّق كله أو مفيش حاجة منه.
      await query("BEGIN");
      await query(migration.sql);
      await query(
        `INSERT INTO schema_migrations (version, name) VALUES ($1, $2)
         ON CONFLICT (version) DO NOTHING`,
        [migration.version, migration.name]
      );
      await query("COMMIT");

      if (options.verbose) {
        console.log(`  ✓ ${migration.version} · ${migration.name}`);
      }
      results.push({ ...label(migration), applied: true });
    } catch (error) {
      // التراجع مهم: من غيره معاملة فاشلة بتسيب الداتابيز مقفولة أو
      // نص-متغيّرة. الفشل بيتسجّل في النتيجة وبيتم رفعه للمستدعي.
      try {
        await query("ROLLBACK");
      } catch {
        // الاتصال ممكن يكون مات أصلًا — مفيش حاجة نعملها.
      }
      if (options.verbose) {
        console.error(`  ✗ ${migration.version} · ${migration.name}`);
        console.error(`    ${(error as Error).message.split("\n")[0]}`);
      }
      results.push({
        ...label(migration),
        applied: false,
        error: (error as Error).message,
      });
      // مبنكملش: الترحيلات مرتّبة، واللي بعد الفاشل بيعتمد عليه غالبًا.
      throw Object.assign(new Error(
        `migration ${migration.version} (${migration.name}) failed: ${(error as Error).message}`
      ), { results });
    }
  }

  return results;
}

function label(m: Migration) {
  return { version: m.version, name: m.name };
}
