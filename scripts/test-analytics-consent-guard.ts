import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET as getConsent, POST as setConsent } from "../src/app/api/privacy/consent/route";
import { POST as track } from "../src/app/api/track/route";
import { POST as metaCapi } from "../src/app/api/meta-capi/route";
import { POLICY_VERSION } from "../src/components/analytics/consent";
import {
  ANALYTICS_CONSENT_COOKIE,
  createAnalyticsConsentToken,
  hasValidAnalyticsConsent,
} from "../src/server/consentToken";
import { getDatabaseSslOptions } from "../src/lib/db";
import { checkRateLimitShared } from "../src/server/rateLimit";

const ORIGIN = "https://happy-farm.test";
const SECRET = "unit-test-only-session-secret-at-least-32-bytes";

function makeRequest(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("origin", ORIGIN);
  headers.set("host", "happy-farm.test");
  const nextInit = { ...init, headers } as ConstructorParameters<typeof NextRequest>[1];
  return new NextRequest(`${ORIGIN}${path}`, nextInit);
}

async function main() {
  process.env.ADMIN_SESSION_SECRET = SECRET;
  assert.deepEqual(getDatabaseSslOptions("postgres://db.example.test/app"), { rejectUnauthorized: true });
  assert.deepEqual(getDatabaseSslOptions("postgres://db.example.test/app", "false"), { rejectUnauthorized: false });
  assert.equal(getDatabaseSslOptions("postgres://localhost/app"), undefined);
  console.log("PASS database TLS verifies certificates by default and keeps localhost unencrypted");
  delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
  delete process.env.META_CAPI_ACCESS_TOKEN;
  for (const key of ["DATABASE_URL_POOLED", "POSTGRES_URL_POOLED", "DATABASE_URL", "POSTGRES_URL", "NEON_DATABASE_URL"]) {
    delete process.env[key];
  }

  const token = createAnalyticsConsentToken(POLICY_VERSION);
  assert.ok(token);
  const valid = makeRequest("/api/track", { headers: { cookie: `${ANALYTICS_CONSENT_COOKIE}=${token}` } });
  assert.equal(hasValidAnalyticsConsent(valid, POLICY_VERSION), true);
  assert.equal(hasValidAnalyticsConsent(valid, "stale-policy"), false);
  const forged = makeRequest("/api/track", { headers: { cookie: `${ANALYTICS_CONSENT_COOKIE}=${token}.forged` } });
  assert.equal(hasValidAnalyticsConsent(forged, POLICY_VERSION), false);
  console.log("PASS signed consent receipt is required and policy-bound");

  const fallbackOptions = { limit: 2, windowMs: 60_000, namespace: "test-shared-limiter-fallback" };
  assert.equal((await checkRateLimitShared("203.0.113.40", fallbackOptions)).allowed, true);
  assert.equal((await checkRateLimitShared("203.0.113.40", fallbackOptions)).allowed, true);
  assert.equal((await checkRateLimitShared("203.0.113.40", fallbackOptions)).allowed, false);
  console.log("PASS shared limiter falls back to a bounded per-instance limiter without a DB");

  const noReceipt = await track(makeRequest("/api/track", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sessionKey: "no-consent", events: [] }),
  }));
  assert.equal(noReceipt.status, 403);
  console.log("PASS /api/track refuses direct posts without server consent");

  const tooLarge = await track(makeRequest("/api/track", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${ANALYTICS_CONSENT_COOKIE}=${token}`,
    },
    body: JSON.stringify({ sessionKey: "too-large", padding: "x".repeat(130 * 1024) }),
  }));
  assert.equal(tooLarge.status, 413);
  console.log("PASS /api/track enforces a streamed request-byte cap");

  const consentPost = await setConsent(makeRequest("/api/privacy/consent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ granted: true, policyVersion: POLICY_VERSION }),
  }));
  assert.equal(consentPost.status, 200);
  const setCookie = consentPost.headers.get("set-cookie") ?? "";
  assert.match(setCookie, new RegExp(`^${ANALYTICS_CONSENT_COOKIE}=`));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookieValue = setCookie.match(new RegExp(`^${ANALYTICS_CONSENT_COOKIE}=([^;]+)`))?.[1];
  assert.ok(cookieValue);
  const verified = await getConsent(makeRequest("/api/privacy/consent", {
    headers: { cookie: `${ANALYTICS_CONSENT_COOKIE}=${cookieValue}` },
  }));
  assert.deepEqual(await verified.json(), { granted: true });
  console.log("PASS consent endpoint issues an HttpOnly, signed receipt");

  const crossOrigin = await setConsent(new NextRequest(`${ORIGIN}/api/privacy/consent`, {
    method: "POST",
    headers: { origin: "https://attacker.test", host: "happy-farm.test", "content-type": "application/json" },
    body: JSON.stringify({ granted: true, policyVersion: POLICY_VERSION }),
  }));
  assert.equal(crossOrigin.status, 403);
  console.log("PASS consent changes reject cross-origin requests");

  const revoke = await setConsent(makeRequest("/api/privacy/consent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ granted: false, policyVersion: POLICY_VERSION }),
  }));
  assert.equal(revoke.status, 200);
  assert.match(revoke.headers.get("set-cookie") ?? "", /Max-Age=0/i);
  console.log("PASS consent withdrawal expires the server receipt");

  const blockedCapi = await metaCapi(makeRequest("/api/meta-capi", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ eventName: "Purchase" }),
  }));
  assert.equal(blockedCapi.status, 403);
  console.log("PASS Meta CAPI refuses requests without server consent");

  const allowedCapiWithoutConfig = await metaCapi(makeRequest("/api/meta-capi", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${ANALYTICS_CONSENT_COOKIE}=${token}`,
    },
    body: JSON.stringify({ eventName: "Purchase" }),
  }));
  assert.equal(allowedCapiWithoutConfig.status, 200);
  assert.deepEqual(await allowedCapiWithoutConfig.json(), { ok: true, skipped: true });
  console.log("PASS Meta CAPI safely no-ops when integration credentials are absent");
}

main().catch((error) => {
  console.error("FAIL analytics consent guard tests:", error);
  process.exitCode = 1;
});
