/**
 * ترحيلات الداتابيز — مرقّمة ومرتّبة.
 *
 * ليه ملف منفصل:
 *   كان كل الـDDL محشور جوّه `ensureSchema()` ورا بعضه. ده بيشتغل، بس
 *   مع أول تغيير بيفقد خاصيتين مهمتين: مش عارف أنهي ترحيل اتطبّق على
 *   أنهي داتابيز، ومفيش ترتيب مضمون بين التغييرات اللي بتعتمد على
 *   بعضها. لما الداتابيز تكبر، ده بيبقى أصل كل المشاكل.
 *
 * القاعدة هنا:
 *   1. كل ترحيل ليه رقم. الأرقام مبتتغيّرش ومبتتعادش.
 *   2. `runMigrations()` بيسأل `schema_migrations` إيه اللي اتطبّق،
 *      وبينفّذ الناقص بالترتيب، كل واحد في معاملة لوحده.
 *   3. الترحيلات القديمة مبتتعدّلش. لو محتاج تغيير، بتضيف ترحيل جديد.
 *   4. كل ترحيل لازم يكون قابل لإعادة التشغيل بدون ضرر (IF NOT EXISTS،
 *      أو DO block بيتحقق الأول) — لأن الفشل في النص بيسيب الداتابيز
 *      في حالة مش معروفة.
 *
 * النتيجة: `SELECT * FROM schema_migrations` بيقولك بالظبط الداتابيز دي
 * عندها إيه، و`ORDER BY version` بيقولك إمتى.
 */

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  /* ---------------------------------------------------------------- 1 --- */
  {
    version: 1,
    name: "core_orders_and_overrides",
    sql: `
      CREATE TABLE IF NOT EXISTS orders (
        order_number   text PRIMARY KEY,
        created_at     timestamptz NOT NULL DEFAULT now(),
        status         text NOT NULL DEFAULT 'pending_confirmation',
        customer_name  text NOT NULL,
        phone          text NOT NULL,
        zone_name      text,
        total_egp      numeric,
        data           jsonb NOT NULL
      );

      CREATE INDEX IF NOT EXISTS orders_created_at_idx
        ON orders (created_at DESC);

      CREATE TABLE IF NOT EXISTS product_overrides (
        product_id text PRIMARY KEY,
        payload    jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      -- القيود: NOT VALID عشان صف قديم غلط ميمنعش الترحيل، وبتتطبّق
      -- على كل كتابة جديدة من لحظة الإضافة.
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_status_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_status_check
            CHECK (status IN ('pending_confirmation','confirmed','preparing','delivered'))
            NOT VALID;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_phone_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_phone_check
            CHECK (length(btrim(phone)) BETWEEN 8 AND 20) NOT VALID;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_total_check') THEN
          ALTER TABLE orders ADD CONSTRAINT orders_total_check
            CHECK (total_egp IS NULL OR total_egp >= 0) NOT VALID;
        END IF;
      END $$;

      CREATE INDEX IF NOT EXISTS orders_status_created_idx
        ON orders (status, created_at DESC);

      -- تاريخ تعديلات المنتجات: الحذف والكتابة فوق السعر بيضيّع القيمة
      -- القديمة للأبد من غير الجدول ده.
      CREATE TABLE IF NOT EXISTS product_override_history (
        id         bigserial PRIMARY KEY,
        product_id text        NOT NULL,
        payload    jsonb       NOT NULL,
        saved_at   timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS product_override_history_product_idx
        ON product_override_history (product_id, saved_at DESC);

      CREATE OR REPLACE FUNCTION record_product_override_history()
      RETURNS trigger AS $body$
      BEGIN
        IF TG_OP = 'UPDATE' AND OLD.payload IS DISTINCT FROM NEW.payload THEN
          INSERT INTO product_override_history (product_id, payload, saved_at)
          VALUES (OLD.product_id, OLD.payload, now());
        ELSIF TG_OP = 'DELETE' THEN
          INSERT INTO product_override_history (product_id, payload, saved_at)
          VALUES (OLD.product_id, OLD.payload, now());
        END IF;
        RETURN NULL;
      END;
      $body$ LANGUAGE plpgsql;

      DO $do$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'product_override_history_trg') THEN
          CREATE TRIGGER product_override_history_trg
            AFTER UPDATE OR DELETE ON product_overrides
            FOR EACH ROW EXECUTE FUNCTION record_product_override_history();
        END IF;
      END $do$;
    `,
  },

  /* ---------------------------------------------------------------- 2 --- */
  {
    version: 2,
    name: "customers_and_order_line_items",
    sql: `
      -- ── العملاء ────────────────────────────────────────────────────────
      -- الطلب بيخزّن الاسم والتليفون كنص، فمفيش طريقة نعرف إن العميل ده
      -- رجع تاني. الجدول ده بيحوّل التليفون لهوية ثابتة، والتجميع بيتم
      -- من جدول الطلبات نفسه عشان يبقى قابل لإعادة الحساب في أي وقت.
      CREATE TABLE IF NOT EXISTS customers (
        id            bigserial   PRIMARY KEY,
        phone         text        NOT NULL UNIQUE,
        name          text        NOT NULL,
        first_seen_at timestamptz NOT NULL DEFAULT now(),
        last_seen_at  timestamptz NOT NULL DEFAULT now(),
        orders_count  integer     NOT NULL DEFAULT 0,
        lifetime_egp  numeric     NOT NULL DEFAULT 0,
        notes         text
      );

      CREATE INDEX IF NOT EXISTS customers_last_seen_idx
        ON customers (last_seen_at DESC);

      -- ── سطور الطلب ─────────────────────────────────────────────────────
      -- الأصناف عايشة جوه orders.data (jsonb). ده كويس للعرض، وسيّء
      -- للتقارير: "إجمالي مبيعات المنتج ده" بيحتاج تفكيك JSON لكل صف.
      -- الجدول ده نسخة مقروءة للاستعلامات. المصدر يفضل data، والجدول
      -- ده بيتحدّث من trigger عشان ميتعارضش مع الكتابة الأصلية.
      CREATE TABLE IF NOT EXISTS order_lines (
        id             bigserial   PRIMARY KEY,
        order_number   text        NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
        ref_id         text        NOT NULL,
        kind           text        NOT NULL,
        name_ar        text,
        quantity       numeric     NOT NULL DEFAULT 1,
        line_total_egp numeric,
        created_at     timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT order_lines_qty_check CHECK (quantity > 0)
      );

      CREATE INDEX IF NOT EXISTS order_lines_order_idx
        ON order_lines (order_number);
      CREATE INDEX IF NOT EXISTS order_lines_ref_idx
        ON order_lines (ref_id);

      -- ── مزامنة العملاء والسطور من الطلبات ──────────────────────────────
      -- الدالة بتعيد الحساب من orders بدل ما تزوّد عدّاد. الزيادة
      -- بتتكرر لو الـUPSERT اتنفّذ مرتين؛ إعادة الحساب مبتتكررش.
      CREATE OR REPLACE FUNCTION sync_order_side_tables()
      RETURNS trigger AS $body$
      DECLARE
        v_total  numeric;
        v_count  integer;
        v_first  timestamptz;
        v_last   timestamptz;
        v_name   text;
        line     jsonb;
      BEGIN
        -- 1) العميل
        IF NEW.phone IS NOT NULL AND length(btrim(NEW.phone)) > 0 THEN
          SELECT count(*), coalesce(sum(total_egp), 0), min(created_at), max(created_at)
            INTO v_count, v_total, v_first, v_last
            FROM orders
           WHERE phone = NEW.phone;

          v_name := coalesce(nullif(btrim(NEW.customer_name), ''), NEW.phone);

          INSERT INTO customers (phone, name, first_seen_at, last_seen_at, orders_count, lifetime_egp)
          VALUES (NEW.phone, v_name, v_first, v_last, v_count, v_total)
          ON CONFLICT (phone) DO UPDATE SET
            name          = EXCLUDED.name,
            last_seen_at  = greatest(customers.last_seen_at, EXCLUDED.last_seen_at),
            orders_count  = EXCLUDED.orders_count,
            lifetime_egp  = EXCLUDED.lifetime_egp;
        END IF;

        -- 2) سطور الطلب — بنمسح ونعيد الكتابة عشان تعديل طلب موجود
        --    ميخلّفش سطور قديمة مكرّرة.
        DELETE FROM order_lines WHERE order_number = NEW.order_number;

        IF jsonb_typeof(NEW.data -> 'items') = 'array' THEN
          FOR line IN SELECT * FROM jsonb_array_elements(NEW.data -> 'items')
          LOOP
            CONTINUE WHEN line IS NULL;

            INSERT INTO order_lines (
              order_number, ref_id, kind, name_ar, quantity, line_total_egp
            ) VALUES (
              NEW.order_number,
              coalesce(line ->> 'refId', line ->> 'productId', 'unknown'),
              coalesce(line ->> 'kind', 'product'),
              coalesce(line ->> 'nameAr', line ->> 'variantSummaryAr'),
              greatest(coalesce(nullif(line ->> 'quantity', '')::numeric, 1), 0.001),
              CASE
                WHEN line ->> 'lineTotalEgp' IS NOT NULL
                  THEN (line ->> 'lineTotalEgp')::numeric
                WHEN line ->> 'unitPriceEgp' IS NOT NULL
                  THEN (line ->> 'unitPriceEgp')::numeric
                       * coalesce(nullif(line ->> 'quantity', '')::numeric, 1)
                ELSE NULL
              END
            );
          END LOOP;
        END IF;

        RETURN NULL;
      END;
      $body$ LANGUAGE plpgsql;

      DO $do$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'orders_side_tables_trg') THEN
          CREATE TRIGGER orders_side_tables_trg
            AFTER INSERT OR UPDATE OF phone, customer_name, total_egp, data ON orders
            FOR EACH ROW EXECUTE FUNCTION sync_order_side_tables();
        END IF;
      END $do$;
    `,
  },

  /* ---------------------------------------------------------------- 3 --- */
  {
    version: 3,
    name: "order_status_history",
    sql: `
      -- الحالة عمود واحد بيتكتب فوقه، فبعد أول تغيير مفيش إجابة على
      -- "امتى اتأكد الطلب ومين أكّده". ده أول سؤال بيتسأل في أي نزاع
      -- مع عميل، ومحتاج سجل إضافة-فقط.
      CREATE TABLE IF NOT EXISTS order_events (
        id           bigserial   PRIMARY KEY,
        order_number text        NOT NULL REFERENCES orders(order_number) ON DELETE CASCADE,
        from_status  text,
        to_status    text        NOT NULL,
        actor        text        NOT NULL DEFAULT 'system',
        created_at   timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS order_events_order_idx
        ON order_events (order_number, created_at DESC);
      CREATE INDEX IF NOT EXISTS order_events_created_idx
        ON order_events (created_at DESC);

      CREATE OR REPLACE FUNCTION record_order_status_change()
      RETURNS trigger AS $body$
      BEGIN
        IF TG_OP = 'INSERT' THEN
          INSERT INTO order_events (order_number, from_status, to_status, actor)
          VALUES (NEW.order_number, NULL, NEW.status, 'order_created');
        ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
          INSERT INTO order_events (order_number, from_status, to_status, actor)
          VALUES (NEW.order_number, OLD.status, NEW.status, 'status_update');
        END IF;
        RETURN NULL;
      END;
      $body$ LANGUAGE plpgsql;

      DO $do$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'orders_status_history_trg') THEN
          CREATE TRIGGER orders_status_history_trg
            AFTER INSERT OR UPDATE OF status ON orders
            FOR EACH ROW EXECUTE FUNCTION record_order_status_change();
        END IF;
      END $do$;
    `,
  },

  /* ---------------------------------------------------------------- 6 --- */
  {
    version: 6,
    name: "full_behaviour_tracking",
    sql: `
  /* ── 1 · الجلسات ──────────────────────────────────────────────────── */
  CREATE TABLE IF NOT EXISTS visitor_sessions (
    id            bigserial   PRIMARY KEY,
    session_key   text        NOT NULL UNIQUE,
    ip            text,
    user_agent    text,
    device        text,
    os            text,
    browser       text,
    language      text,
    timezone      text,
    screen        text,
    viewport      text,
    referrer      text,
    landing_path  text,
    utm_source    text,
    utm_medium    text,
    utm_campaign  text,
    customer_id   bigint      REFERENCES customers(id) ON DELETE SET NULL,
    order_number  text        REFERENCES orders(order_number) ON DELETE SET NULL,
    started_at    timestamptz NOT NULL DEFAULT now(),
    last_seen_at  timestamptz NOT NULL DEFAULT now(),
    page_views    integer     NOT NULL DEFAULT 0,
    event_count   integer     NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS visitor_sessions_started_idx
    ON visitor_sessions (started_at DESC);
  CREATE INDEX IF NOT EXISTS visitor_sessions_ip_idx
    ON visitor_sessions (ip, started_at DESC);
  CREATE INDEX IF NOT EXISTS visitor_sessions_customer_idx
    ON visitor_sessions (customer_id);

  /* ── 2 · الأحداث ──────────────────────────────────────────────────── */
  CREATE TABLE IF NOT EXISTS visitor_event_log (
    id           bigserial   PRIMARY KEY,
    session_key  text        NOT NULL,
    event        text        NOT NULL,
    path         text,
    label        text,
    value_num    numeric,
    value_text   text,
    x            integer,
    y            integer,
    scroll_pct   integer,
    duration_ms  integer,
    meta         jsonb,
    created_at   timestamptz NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS visitor_event_log_session_idx
    ON visitor_event_log (session_key, created_at DESC);
  CREATE INDEX IF NOT EXISTS visitor_event_log_event_idx
    ON visitor_event_log (event, created_at DESC);
  CREATE INDEX IF NOT EXISTS visitor_event_log_path_idx
    ON visitor_event_log (path, created_at DESC);
  CREATE INDEX IF NOT EXISTS visitor_event_log_created_idx
    ON visitor_event_log (created_at DESC);

  /* ── 3 · البحث ────────────────────────────────────────────────────── */
  CREATE TABLE IF NOT EXISTS search_queries (
    id           bigserial   PRIMARY KEY,
    session_key  text,
    query        text        NOT NULL,
    results      integer,
    clicked_ref  text,
    path         text,
    created_at   timestamptz NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS search_queries_created_idx
    ON search_queries (created_at DESC);
  CREATE INDEX IF NOT EXISTS search_queries_query_idx
    ON search_queries (query);

  /* ── 4 · النماذج وحرف بحرف ────────────────────────────────────────── */
  -- كل سطر = حقل واحد في نموذج واحد. مش بنخزّن قيمة كل ضغطة كسطر
  -- منفصل: الحقل اللي بيتكتب فيه ٢٠ حرف كان هيعمل ٢٠ سطر، وبعد شهور
  -- الجدول يبقى ملايين السطور من غير فايدة. بنخزّن القيمة النهائية
  -- ومسار الكتابة، وبنخزّن حالة التخلّي عن النموذج كسطر مستقل.
  CREATE TABLE IF NOT EXISTS form_events (
    id           bigserial   PRIMARY KEY,
    session_key  text,
    form_id      text        NOT NULL,
    field_name   text        NOT NULL,
    value        text,
    value_len    integer,
    edits        integer     NOT NULL DEFAULT 0,
    path         text,
    abandoned    boolean     NOT NULL DEFAULT false,
    created_at   timestamptz NOT NULL DEFAULT now(),
    updated_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_key, form_id, field_name)
  );

  CREATE INDEX IF NOT EXISTS form_events_form_idx
    ON form_events (form_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS form_events_abandoned_idx
    ON form_events (abandoned) WHERE abandoned = true;
`,
  },

  /* ---------------------------------------------------------------- 4 --- */
  {
    version: 4,
    name: "inventory_and_reservations",
    sql: `
      -- ── المخزون ────────────────────────────────────────────────────────
      -- "المتاح" مش رقم مخزّن، ده مجموع محسوب: الموجود − المحجوز.
      -- تخزينه كعمود معناها نسختين من الحقيقة بتختلفوا مع الوقت.
      CREATE TABLE IF NOT EXISTS inventory (
        product_id text        PRIMARY KEY,
        on_hand    numeric     NOT NULL DEFAULT 0,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT inventory_on_hand_check CHECK (on_hand >= 0)
      );

      -- ── الحجز المؤقت ───────────────────────────────────────────────────
      -- من غير حجز، عميلين ممكن يشوفوا آخر وحدة متاحة ويشتريها الاتنين.
      -- الحجز بيخلق حالة بين "متاح" و"متباع"، وله وقت انتهاء عشان
      -- سلة مهجورة متقفلش المخزون للأبد.
      CREATE TABLE IF NOT EXISTS stock_reservations (
        id           bigserial   PRIMARY KEY,
        product_id   text        NOT NULL REFERENCES inventory(product_id) ON DELETE CASCADE,
        quantity     numeric     NOT NULL,
        order_number text        REFERENCES orders(order_number) ON DELETE CASCADE,
        status       text        NOT NULL DEFAULT 'held',
        expires_at   timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
        created_at   timestamptz NOT NULL DEFAULT now(),
        -- قيد واحد بيمنع الحالتين النهائيتين من إنهم يحصلوا مع بعض
        CONSTRAINT stock_reservations_status_check
          CHECK (status IN ('held','committed','released','expired')),
        CONSTRAINT stock_reservations_qty_check CHECK (quantity > 0)
      );

      CREATE INDEX IF NOT EXISTS stock_reservations_live_idx
        ON stock_reservations (product_id, expires_at)
        WHERE status = 'held';
      CREATE INDEX IF NOT EXISTS stock_reservations_order_idx
        ON stock_reservations (order_number);

      -- ── سجل حركة المخزون ───────────────────────────────────────────────
      -- كل تغيير سطر بإشارة وسبب. الموجود = مجموع السطور. ده بيسهّل
      -- الإجابة على "ليه الرقم ده كده" بعد شهور.
      CREATE TABLE IF NOT EXISTS stock_movements (
        id              bigserial   PRIMARY KEY,
        product_id      text        NOT NULL,
        delta           numeric     NOT NULL,
        reason          text        NOT NULL,
        order_number    text,
        created_at      timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT stock_movements_delta_check CHECK (delta <> 0)
      );

      CREATE INDEX IF NOT EXISTS stock_movements_product_idx
        ON stock_movements (product_id, created_at DESC);
    `,
  },

  /* ---------------------------------------------------------------- 5 --- */
  {
    version: 5,
    name: "activity_log_and_visitor_events",
    sql: `
      -- ── سجل النشاط ─────────────────────────────────────────────────────
      -- مين عمل إيه وامتى: تعديل حالة، حذف، تغيير كتالوج. إضافة-فقط
      -- ومفيش تحديث ولا حذف، عشان السجل يفضل حجّة.
      CREATE TABLE IF NOT EXISTS activity_log (
        id          bigserial   PRIMARY KEY,
        actor       text        NOT NULL DEFAULT 'system',
        action      text        NOT NULL,
        entity      text,
        entity_id   text,
        payload     jsonb,
        created_at  timestamptz NOT NULL DEFAULT now()
      );

      CREATE INDEX IF NOT EXISTS activity_log_created_idx
        ON activity_log (created_at DESC);
      CREATE INDEX IF NOT EXISTS activity_log_entity_idx
        ON activity_log (entity, entity_id, created_at DESC);

      -- ── أحداث الزيارة ──────────────────────────────────────────────────
      -- الحدث بيتسجّل، والشخص لأ.
      --
      -- السبب: العميل اللي بيسلّم طلب مسجّل بالكامل بياناته — ده جزء من
      -- التعاقد. الزائر اللي بيتصفّح بس مفيش تعاقد، وتسجيل هويته بدون
      -- علمه مسؤولية قانونية على صاحب الموقع، ومش محتاجة أصلًا عشان
      -- تعرف إيه اللي بيحصل في الموقع.
      --
      -- اللي بنخزّنه: المسار، ونوع الحدث، والوقت، ونوع الجهاز من
      -- User-Agent، ومعرّف جلسة مجهول بيتولّد في الذاكرة وبينتهي مع
      -- التاب. مفيش IP، مفيش إيميل، مفيش أي معرّف بيعيش بعد الجلسة.
      CREATE TABLE IF NOT EXISTS visitor_events (
        id           bigserial   PRIMARY KEY,
        event        text        NOT NULL,
        path         text        NOT NULL,
        referrer     text,
        device       text,
        session_hash text,
        created_at   timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT visitor_events_event_check
          CHECK (event IN ('page_view','add_to_cart','checkout_start','product_view','search'))
      );

      CREATE INDEX IF NOT EXISTS visitor_events_created_idx
        ON visitor_events (created_at DESC);
      CREATE INDEX IF NOT EXISTS visitor_events_path_idx
        ON visitor_events (path, created_at DESC);
      CREATE INDEX IF NOT EXISTS visitor_events_event_idx
        ON visitor_events (event, created_at DESC);
    `,
  },
  /* ---------------------------------------------------------------- 7 --- */
  {
    version: 7,
    name: "exhaustive_collection",
    sql: `
      /* بصمة الجهاز */
      CREATE TABLE IF NOT EXISTS visitor_fingerprints (
        id                   bigserial   PRIMARY KEY,
        session_key          text        NOT NULL UNIQUE,
        canvas_hash          text,
        webgl_vendor         text,
        webgl_renderer       text,
        audio_hash           text,
        fonts                jsonb,
        plugins              jsonb,
        hardware_concurrency integer,
        device_memory_gb     numeric,
        max_touch_points     integer,
        color_depth          integer,
        pixel_ratio          numeric,
        do_not_track         text,
        ad_blocker           boolean,
        cookies_enabled      boolean,
        storage_quota_mb     numeric,
        connection_type      text,
        connection_downlink  numeric,
        connection_rtt       integer,
        gpu_arch             text,
        user_agent_full      text,
        languages            jsonb,
        created_at           timestamptz NOT NULL DEFAULT now()
      );

      /* أداء كل صفحة */
      CREATE TABLE IF NOT EXISTS page_performance (
        id           bigserial   PRIMARY KEY,
        session_key  text,
        path         text,
        dns_ms       integer,
        tcp_ms       integer,
        tls_ms       integer,
        ttfb_ms      integer,
        dom_ready_ms integer,
        load_ms      integer,
        lcp_ms       integer,
        cls          numeric,
        inp_ms       integer,
        fcp_ms       integer,
        resources    integer,
        transfer_kb  numeric,
        created_at   timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS page_performance_created_idx
        ON page_performance (created_at DESC);

      /* كل حرف */
      CREATE TABLE IF NOT EXISTS keystroke_log (
        id          bigserial   PRIMARY KEY,
        session_key text        NOT NULL,
        path        text,
        form_id     text,
        field_name  text,
        key_char    text,
        key_code    text,
        event_type  text,
        delta_ms    integer,
        at_ms       bigint,
        value_after text,
        created_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS keystroke_log_session_idx
        ON keystroke_log (session_key, created_at DESC);
      CREATE INDEX IF NOT EXISTS keystroke_log_field_idx
        ON keystroke_log (field_name, created_at DESC);

      /* حركة الماوس */
      CREATE TABLE IF NOT EXISTS mouse_track (
        id          bigserial   PRIMARY KEY,
        session_key text        NOT NULL,
        path        text,
        points      jsonb       NOT NULL,
        point_count integer     NOT NULL,
        chunk_start timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS mouse_track_session_idx
        ON mouse_track (session_key, chunk_start DESC);

      /* التفاعلات الواعية */
      CREATE TABLE IF NOT EXISTS interaction_log (
        id          bigserial   PRIMARY KEY,
        session_key text        NOT NULL,
        path        text,
        kind        text        NOT NULL,
        target      text,
        detail      jsonb,
        created_at  timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT interaction_log_kind_check CHECK (kind IN (
          'focus','blur','copy','paste','cut','select','contextmenu',
          'resize','orientation','visibility','idle','resume',
          'media_play','media_pause','media_seek','print','scroll_position'
        ))
      );
      CREATE INDEX IF NOT EXISTS interaction_log_session_idx
        ON interaction_log (session_key, created_at DESC);

      /* اللي اتشاف في الشاشة */
      CREATE TABLE IF NOT EXISTS element_visibility (
        id            bigserial   PRIMARY KEY,
        session_key   text,
        path          text,
        selector      text        NOT NULL,
        visible_ms    integer     NOT NULL DEFAULT 0,
        visible_pct   integer     NOT NULL DEFAULT 0,
        first_seen_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (session_key, path, selector)
      );
      CREATE INDEX IF NOT EXISTS element_visibility_selector_idx
        ON element_visibility (selector, visible_ms DESC);

      /* الموقع الجغرافي — بإذن صريح بس */
      CREATE TABLE IF NOT EXISTS visitor_location (
        id          bigserial   PRIMARY KEY,
        session_key text        NOT NULL UNIQUE,
        latitude    numeric,
        longitude   numeric,
        accuracy_m  numeric,
        source      text        NOT NULL,
        created_at  timestamptz NOT NULL DEFAULT now()
      );

      /* توسيع سجل الأحداث */
      ALTER TABLE visitor_event_log ADD COLUMN IF NOT EXISTS element_path text;
      ALTER TABLE visitor_event_log ADD COLUMN IF NOT EXISTS modifiers jsonb;
      ALTER TABLE visitor_event_log ADD COLUMN IF NOT EXISTS viewport_w integer;
      ALTER TABLE visitor_event_log ADD COLUMN IF NOT EXISTS viewport_h integer;
    `,
  },
  {
    version: 8,
    name: "pdpl_decisions_28",
    sql: `
      /*
       * قرارات المراجعة على ٢٨ بند — البنود اللي اتشالت.
       *
       * ٠٢ البصمة الرقمية: الجدول بيتقفل. مفيش كتابة جديدة،
       *    والصفوف القديمة بتتشال لأنها بيانات مشتقة من غير موافقة.
       * ٠٧ سجل الحروف: الأعمدة اللي كانت بتحمل محتوى المستخدم بتتشال
       *    الأسطر اللي فيها. الجدول نفسه بيفضل عشان أعمدة الإحصاء.
       * ١٢ الموقع الجغرافي: الجدول بيتقفل.
       * ٠٦ الفورم: العمود اللي كان بيحمل قيمة الحقل بيتفرّغ.
       *
       * الإيقاف بيسبق المسح: لو المسح فشل، الجدول مقفول على الأقل.
       */
      ALTER TABLE keystroke_log ADD COLUMN IF NOT EXISTS backspaces smallint;

      /* وقف الكتابة على الأعمدة الحاملة للمحتوى */
      UPDATE keystroke_log
         SET key_char = NULL, key_code = NULL, value_after = NULL
       WHERE key_char IS NOT NULL OR key_code IS NOT NULL OR value_after IS NOT NULL;

      /* قيد يمنع أي كتابة محتوى جديد من أي كود قديم */
      ALTER TABLE keystroke_log DROP CONSTRAINT IF EXISTS keystroke_no_content;
      ALTER TABLE keystroke_log
        ADD CONSTRAINT keystroke_no_content
        CHECK (key_char IS NULL AND key_code IS NULL AND value_after IS NULL);

      /* ٠٦ الفورم: قيمة الحقل بتتفرّغ وبتتقفل — الطول والتعديلات بس */
      UPDATE form_events SET value = NULL WHERE value IS NOT NULL;
      ALTER TABLE form_events DROP CONSTRAINT IF EXISTS form_no_raw_value;
      ALTER TABLE form_events
        ADD CONSTRAINT form_no_raw_value CHECK (value IS NULL);

      /* البصمة والموقع: صفوف بتتشال، والجداول بتفضل للتاريخ */
      DELETE FROM visitor_fingerprints;
      DELETE FROM visitor_location;

      COMMENT ON TABLE visitor_fingerprints IS
        'ملغاة بقرار المراجعة (بند ٠٢). مفيش كتابة جديدة — الكود بيستخدم كوكي معرّف عشوائي بعد الموافقة.';
      COMMENT ON TABLE visitor_location IS
        'ملغاة بقرار المراجعة (بند ١٢). مفيش كتابة جديدة.';

      /* ١٦ العميل: محتاج مسار فعلي للحذف والتصحيح (حقوق صاحب البيانات) */
      ALTER TABLE customers
        ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz,
        ADD COLUMN IF NOT EXISTS deletion_done_at      timestamptz,
        ADD COLUMN IF NOT EXISTS deletion_note         text;

      CREATE INDEX IF NOT EXISTS customers_deletion_queue_idx
        ON customers (deletion_requested_at)
        WHERE deletion_requested_at IS NOT NULL AND deletion_done_at IS NULL;
    `,
  },
  /* ---------------------------------------------------------------- 9 --- */
  {
    version: 9,
    name: "distributed_rate_limit_buckets",
    sql: `
      CREATE TABLE IF NOT EXISTS rate_limit_buckets (
        key_hash         text PRIMARY KEY,
        window_started_at timestamptz NOT NULL,
        hits             integer NOT NULL CHECK (hits >= 0),
        updated_at       timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS rate_limit_buckets_updated_idx
        ON rate_limit_buckets (updated_at);
    `,
  },
  {
    version: 10,
    name: "customer_directory_backfill",
    sql: `
      -- البحث عن العملاء بالهاتف يجب أن يظل سريعاً مع نمو سجل الطلبات.
      CREATE INDEX IF NOT EXISTS orders_phone_created_at_idx
        ON orders (phone, created_at DESC);

      -- إعادة بناء ملفات العملاء من سجل الفواتير الموجود دون حذف أو تعديل
      -- الطلبات نفسها. يفيد قواعد البيانات التي كان بها طلبات قبل إنشاء
      -- جدول customers أو قبل تفعيل مشغّل مزامنة العملاء.
      WITH totals AS (
        SELECT phone,
               count(*)::integer AS orders_count,
               coalesce(sum(total_egp), 0) AS lifetime_egp,
               min(created_at) AS first_seen_at,
               max(created_at) AS last_seen_at
          FROM orders
         WHERE phone IS NOT NULL
           AND length(btrim(phone)) > 0
           AND phone <> 'REDACTED'
         GROUP BY phone
      ), latest AS (
        SELECT DISTINCT ON (phone) phone, customer_name
          FROM orders
         WHERE phone IS NOT NULL
           AND length(btrim(phone)) > 0
           AND phone <> 'REDACTED'
         ORDER BY phone, created_at DESC, order_number DESC
      )
      INSERT INTO customers (phone, name, first_seen_at, last_seen_at, orders_count, lifetime_egp)
      SELECT t.phone,
             coalesce(nullif(btrim(l.customer_name), ''), t.phone),
             t.first_seen_at,
             t.last_seen_at,
             t.orders_count,
             t.lifetime_egp
        FROM totals t
        JOIN latest l USING (phone)
      ON CONFLICT (phone) DO UPDATE SET
        name          = EXCLUDED.name,
        first_seen_at = least(customers.first_seen_at, EXCLUDED.first_seen_at),
        last_seen_at  = greatest(customers.last_seen_at, EXCLUDED.last_seen_at),
        orders_count  = EXCLUDED.orders_count,
        lifetime_egp  = EXCLUDED.lifetime_egp;

      -- تفكيك سطور الفواتير القديمة التي لم يمر عليها trigger سابقاً.
      INSERT INTO order_lines (order_number, ref_id, kind, name_ar, quantity, line_total_egp)
      SELECT o.order_number,
             coalesce(line ->> 'refId', line ->> 'productId', 'unknown'),
             coalesce(line ->> 'kind', 'product'),
             coalesce(line ->> 'nameAr', line ->> 'variantSummaryAr'),
             greatest(coalesce(nullif(line ->> 'quantity', '')::numeric, 1), 0.001),
             CASE
               WHEN line ->> 'lineTotalEgp' IS NOT NULL
                 THEN (line ->> 'lineTotalEgp')::numeric
               WHEN line ->> 'unitPriceEgp' IS NOT NULL
                 THEN (line ->> 'unitPriceEgp')::numeric
                      * coalesce(nullif(line ->> 'quantity', '')::numeric, 1)
               ELSE NULL
             END
        FROM orders o
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(o.data -> 'items') = 'array'
               THEN o.data -> 'items' ELSE '[]'::jsonb END
        ) AS expanded(line)
       WHERE NOT EXISTS (
         SELECT 1 FROM order_lines existing WHERE existing.order_number = o.order_number
       );
    `,
  },
];
