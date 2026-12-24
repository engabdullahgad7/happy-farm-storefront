// يثبت أن إشعار واتساب الفاشل لا يُسقط الطلب
import assert from "node:assert/strict";

async function main() {
  const fakeToken = "invalid-token-for-test";
  const originalFetch = globalThis.fetch;
  const mockedGraphRequests: string[] = [];
  // These resilience tests must never contact Meta with test payloads, even if
  // the developer machine has WhatsApp credentials configured in .env.local.
  globalThis.fetch = async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith("https://graph.facebook.com/")) {
      throw new Error(`Unexpected outbound request blocked by test: ${url}`);
    }
    mockedGraphRequests.push(url);
    if (url.includes("/v999.0/")) {
      return new Response("<html>unknown Graph version</html>", {
        status: 404,
        headers: { "Content-Type": "text/html" },
      });
    }
    return new Response(
      JSON.stringify({ error: { message: "synthetic unauthorized" } }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  };

  process.env.DATABASE_URL_POOLED = process.env.TEST_DB!;
  process.env.WHATSAPP_TOKEN = fakeToken;
  process.env.WHATSAPP_PHONE_NUMBER_ID = "1543714428824531";
  process.env.WHATSAPP_RECIPIENT = "201098558809";
  process.env.WHATSAPP_GRAPH_VERSION = "v27.0";

  const wa = await import("../src/server/whatsapp");

  let pass = 0;
  const ok = (l: string) => { pass++; console.log("  ✓ " + l); };

  const order = {
    orderNumber: "HF-WA-0001",
    createdAt: new Date().toISOString(),
    status: "pending_confirmation",
    customerName: "اختبار فشل واتساب",
    phone: "01153079081",
    zoneNameAr: "الجيزة",
    totalEgp: 535,
    subtotalEgp: 460,
    items: [{ kind: "product", refId: "prod-fillet-solo", nameAr: "x", weightKg: 1, quantity: 1, uid: "p:1" }],
  } as any;

  // توكن غلط: Meta سترفض. المطلوب: ترجع "failed" ولا ترمي استثناء.
  let threw = false;
  let result: any = null;
  try {
    result = await wa.pushOrderToWhatsApp(order, { imageBase64: null, imageLink: null });
  } catch (e) {
    threw = true;
    console.log("     ✗ رمى استثناء:", (e as Error).message);
  }
  assert.equal(threw, false, "pushOrderToWhatsApp رمى استثناء!");
  ok("pushOrderToWhatsApp لا يرمي استثناء عند رفض Meta");

  assert.ok(result && result.channel === "failed", "المتوقع failed، وجاء: " + JSON.stringify(result));
  ok("يرجع channel=failed بدل ما يرمي");

  // جراف غلط تماماً (نسخة غير موجودة) — يفضل ما يرمي
  process.env.WHATSAPP_GRAPH_VERSION = "v999.0";
  let threw2 = false;
  try {
    await wa.pushOrderToWhatsApp(order, { imageBase64: null, imageLink: null });
  } catch { threw2 = true; }
  assert.equal(threw2, false);
  ok("نسخة Graph غير موجودة لا تُسقط الطلب");

  // عنوان شبكة ميت
  process.env.WHATSAPP_GRAPH_VERSION = "v27.0";
  process.env.WHATSAPP_TOKEN = "x".repeat(20);
  let threw3 = false;
  try {
    await wa.pushOrderToWhatsApp(order, { imageBase64: "iVBORw0KGgo=", imageLink: null });
  } catch { threw3 = true; }
  assert.equal(threw3, false);
  ok("رفع صورة فاشل لا يُسقط الطلب");

  // الحالة الواقعية: طلب ناقص الحقول الاختيارية (variantSummaryAr غايب)
  const partial: any = {
    orderNumber: "HF-WA-0002",
    createdAt: new Date().toISOString(),
    status: "pending_confirmation",
    customerName: "طلب ناقص",
    phone: "01153079081",
    zoneNameAr: "الجيزة",
    subtotalEgp: 460,
    totalEgp: 535,
    items: [{ kind: "product", refId: "prod-fillet-solo", nameAr: "x", weightKg: 1, quantity: 1, uid: "p:1" }],
  };
  let threw4 = false;
  try {
    await wa.pushOrderToWhatsApp(partial, { imageBase64: null, imageLink: null });
  } catch { threw4 = true; }
  assert.equal(threw4, false);
  ok("طلب ناقص variantSummaryAr لا يُسقط الطلب");

  assert.ok(mockedGraphRequests.length >= 5, "expected mocked Graph calls");
  assert.ok(
    mockedGraphRequests.every((url) => url.startsWith("https://graph.facebook.com/")),
    "all network calls must remain inside the Graph API stub"
  );
  globalThis.fetch = originalFetch;
  console.log(`  ✓ ${mockedGraphRequests.length} طلب Graph مُحاكًى؛ لم يُرسل أي طلب خارجي`);
  console.log(`\n${pass}/5 PASS — الإشعار الفاشل لا يُسقط الطلب`);
}

main().catch((e) => { console.error("\n✗ FAIL:", e.message); process.exit(1); });
