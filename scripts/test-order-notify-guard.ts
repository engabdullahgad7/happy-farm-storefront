import assert from "node:assert/strict";
import { POST } from "../src/app/api/orders/notify/route";

const site = "https://happy-farm.test";

function makeRequest(body: unknown): Request {
  return new Request(`${site}/api/orders/notify`, {
    method: "POST",
    headers: {
      origin: site,
      host: "happy-farm.test",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function payload(overrides: Record<string, unknown> = {}) {
  const { order: orderOverrides, ...bodyOverrides } = overrides;
  return {
    order: {
      orderNumber: "test-order",
      items: [],
      phone: "01012345678",
      ...((orderOverrides as Record<string, unknown> | undefined) ?? {}),
    },
    ...bodyOverrides,
  };
}

async function assertGuardResponse(body: unknown, expectedCode: string, status = 400) {
  const response = await POST(makeRequest(body));
  const json = (await response.json()) as { code?: string };
  assert.equal(response.status, status);
  assert.equal(json.code, expectedCode);
}

async function main() {
  delete process.env.TURNSTILE_SECRET_KEY;

  await assertGuardResponse(payload({ website: "filled" }), "BOT_HONEYPOT");
  console.log("PASS /api/orders/notify rejects a populated honeypot");

  await assertGuardResponse(
    payload({ formStartedAt: Date.now() }),
    "BOT_TOO_FAST"
  );
  console.log("PASS /api/orders/notify rejects a too-fast submission");

  await assertGuardResponse(
    payload({ order: { phone: "01912345678" } }),
    "INVALID_PHONE"
  );
  console.log("PASS /api/orders/notify rejects invalid Egyptian phone numbers");

  await assertGuardResponse(
    payload({ order: { address: "x".repeat(17 * 1024) } }),
    "PAYLOAD_TOO_LARGE",
    413
  );
  console.log("PASS /api/orders/notify enforces 16 KB on order data");

  const tooLarge = makeRequest({ padding: "x".repeat(2 * 1024 * 1024) });
  const response = await POST(tooLarge);
  assert.equal(response.status, 413);
  console.log("PASS /api/orders/notify enforces the full-body limit while reading");
}

main().catch((error) => {
  console.error("FAIL notify route guard tests:", error);
  process.exitCode = 1;
});
