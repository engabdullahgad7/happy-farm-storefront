// Offline guard for the text-only 8-variable WhatsApp Utility template payload.
// This test never contacts Meta and never prints secrets.
import assert from "node:assert/strict";

async function main() {
  const originalFetch = globalThis.fetch;
  const captured: Array<{ url: string; payload: any }> = [];
  let mode: "accept" | "reject" = "accept";

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    assert.ok(url.startsWith("https://graph.facebook.com/"), "unexpected outbound request");
    const payload = JSON.parse(String(init?.body ?? "{}"));
    captured.push({ url, payload });

    if (mode === "accept") {
      return new Response(
        JSON.stringify({ messages: [{ id: "wamid.TEST_ACCEPTED" }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const isTemplate = payload.type === "template";
    return new Response(
      JSON.stringify({
        error: isTemplate
          ? {
              code: 132001,
              message: "(#132001) Template name does not exist in the translation",
              error_data: { details: "template name (happy_farm_new_order) does not exist in ar" },
            }
          : {
              code: 131047,
              message: "(#131047) Re-engagement required",
              error_data: { details: "More than 24 hours have passed since the recipient last replied" },
            },
      }),
      { status: isTemplate ? 404 : 400, headers: { "Content-Type": "application/json" } }
    );
  };

  process.env.WHATSAPP_TOKEN = "offline-test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "1451864214681561";
  process.env.WHATSAPP_RECIPIENT = "201153079081";
  process.env.WHATSAPP_GRAPH_VERSION = "v23.0";
  process.env.WHATSAPP_TEMPLATE_NAME = "happy_farm_new_order";
  process.env.WHATSAPP_TEMPLATE_LANG = "ar";

  const wa = await import("../src/server/whatsapp");

  const order: any = {
    orderNumber: "02012027001",
    createdAt: new Date().toISOString(),
    status: "pending_confirmation",
    customerName: "عميل\nاختبار\tتجريبي",
    phone: "01153079081",
    secondaryPhone: "01000000000",
    zoneId: "giza-west",
    zoneNameAr: "الشيخ زايد",
    address: "شارع 1 - عمارة 2 - الدور 3",
    locationUrl: "https://maps.google.com/?q=30.0,31.0",
    deliverySlotAr: "توصيل مبرد",
    paymentMethod: "cod",
    paymentLabelAr: "الدفع عند الاستلام",
    notes: "ملاحظة عامة",
    items: [
      {
        uid: "p:1",
        kind: "product",
        refId: "prod-fillet-solo",
        slug: "fillet",
        nameAr: "فيليه",
        variantSummaryAr: "1 كجم • مقطع",
        unitPriceEgp: 460,
        quantity: 2,
        isMarketRate: false,
        weightKg: 1,
        butcherNote: "تقطيع ناعم",
      },
    ],
    subtotalEgp: 920,
    deliveryFeeEgp: 80,
    totalEgp: 1000,
    hasMarketRateItems: false,
    requiresVipDeposit: false,
  };

  let pass = 0;
  const ok = (label: string) => {
    pass++;
    console.log("  ✓ " + label);
  };

  mode = "accept";
  captured.length = 0;
  const accepted = await wa.pushOrderToWhatsApp(order);
  assert.equal(accepted.channel, "template");
  assert.equal(accepted.messageId, "wamid.TEST_ACCEPTED");
  assert.equal(captured.length, 1, "template success must not send a second text fallback");
  ok("accepted template returns messageId and does not send fallback");

  const templatePayload = captured[0].payload;
  assert.equal(templatePayload.messaging_product, "whatsapp");
  assert.equal(templatePayload.to, "201153079081");
  assert.equal(templatePayload.type, "template");
  assert.equal(templatePayload.template.name, "happy_farm_new_order");
  assert.equal(templatePayload.template.language.code, "ar");
  assert.equal(templatePayload.template.components.length, 1);
  assert.equal(templatePayload.template.components[0].type, "body");
  const params = templatePayload.template.components[0].parameters;
  assert.equal(params.length, 8, "Utility template must receive exactly 8 body variables");
  assert.ok(params.every((p: any) => p.type === "text" && typeof p.text === "string" && p.text.length > 0));
  ok("payload is text-only with exactly 8 non-empty body parameters");

  assert.equal(params[0].text, "02012027001");
  assert.ok(!/[\r\n\t]/.test(params[1].text), "customer name must not contain newline/tab");
  assert.ok(!/ {2,}/.test(params[1].text), "customer name must not contain repeated spaces");
  assert.ok(params[2].text.includes("01153079081") && params[2].text.includes("01000000000"));
  assert.ok(params[3].text.includes("الشيخ زايد") && params[3].text.includes("رابط الموقع"));
  assert.equal(params[4].text, "الدفع عند الاستلام");
  assert.ok(params[5].text.includes("2 × 1 كجم"), "item quantity must be explicit");
  assert.ok(params[5].text.includes("تقطيع ناعم"), "item butcher note must be included");
  assert.ok(params[6].text.includes("1,000") || params[6].text.includes("1000"));
  assert.equal(params[7].text, "ملاحظة عامة");
  ok("field mapping, sanitization, quantity, butcher note and notes variable are correct");

  mode = "reject";
  captured.length = 0;
  const failed = await wa.pushOrderToWhatsApp(order);
  assert.equal(failed.channel, "failed");
  assert.equal(failed.attempts?.length, 2);
  assert.equal(failed.attempts?.[0].channel, "template");
  assert.equal(failed.attempts?.[0].error?.code, 132001);
  assert.equal(failed.attempts?.[1].channel, "text");
  assert.equal(failed.attempts?.[1].error?.code, 131047);
  assert.equal(captured.length, 2);
  ok("failed template + closed 24h window returns structured 132001 / 131047 attempts");

  const marketOrder = { ...order, hasMarketRateItems: true, notes: undefined };
  mode = "accept";
  captured.length = 0;
  await wa.pushOrderToWhatsApp(marketOrder);
  const marketParams = captured[0].payload.template.components[0].parameters;
  assert.ok(marketParams[6].text.includes("تقديري"), "market-rate order total must be labelled estimate");
  assert.equal(marketParams[7].text, "لا توجد ملاحظات");
  ok("market-rate estimate label and empty-notes fallback are correct");

  globalThis.fetch = originalFetch;
  console.log(`\n${pass}/5 PASS — WhatsApp template payload guard`);
}

main().catch((error) => {
  console.error("\n✗ FAIL:", error instanceof Error ? error.message : error);
  process.exit(1);
});
