import assert from "node:assert/strict";
import { guardOrderSubmission, normalizeEgyptPhone } from "../src/server/orderGuard";

async function main() {
  delete process.env.TURNSTILE_SECRET_KEY;

  assert.equal(normalizeEgyptPhone("01012345678"), "01012345678");
  assert.equal(normalizeEgyptPhone("+201112345678"), "01112345678");
  assert.equal(normalizeEgyptPhone("00201234567890"), "01234567890");
  assert.equal(normalizeEgyptPhone("٠١٥١٢٣٤٥٦٧٨"), "01512345678");
  assert.equal(normalizeEgyptPhone("01912345678"), null);
  console.log("PASS phone normalization (local, +20, 0020, Arabic-Indic, invalid)");

  let serial = 0;
  const input = (overrides: Partial<Parameters<typeof guardOrderSubmission>[0]> = {}) => {
    serial += 1;
    return {
      headers: new Headers({ "x-forwarded-for": `198.51.100.${serial}` }),
      phone: `0101234${String(serial).padStart(4, "0")}`,
      ...overrides,
    };
  };

  const valid = await guardOrderSubmission(input());
  assert.equal(valid.ok, true);
  assert.equal(valid.normalizedPhone, "01012340001");
  console.log("PASS valid Egyptian phone is normalized");

  const invalid = await guardOrderSubmission(input({ phone: "01912345678" }));
  assert.equal(invalid.code, "INVALID_PHONE");
  assert.equal(invalid.status, 400);
  console.log("PASS invalid Egyptian phone is rejected");

  const honeypot = await guardOrderSubmission(input({ honeypot: "bot-filled" }));
  assert.equal(honeypot.code, "BOT_HONEYPOT");
  console.log("PASS populated honeypot is rejected");

  const tooFast = await guardOrderSubmission(input({ formStartedAt: Date.now() }));
  assert.equal(tooFast.code, "BOT_TOO_FAST");
  console.log("PASS fast submission is rejected");

  const tooLarge = await guardOrderSubmission(input({ payloadSizeBytes: 16 * 1024 + 1 }));
  assert.equal(tooLarge.code, "PAYLOAD_TOO_LARGE");
  assert.equal(tooLarge.status, 413);
  console.log("PASS oversized order is rejected independently of invoice image");

  const ip = "203.0.113.77";
  let ipLimited;
  for (let i = 1; i <= 6; i += 1) {
    ipLimited = await guardOrderSubmission({
      headers: new Headers({ "x-forwarded-for": ip }),
      phone: `0107654${String(i).padStart(4, "0")}`,
    });
  }
  assert.equal(ipLimited?.code, "RATE_LIMIT_IP");
  assert.equal(ipLimited?.status, 429);
  assert.ok((ipLimited?.retryAfterSec ?? 0) > 0);
  console.log("PASS IP rate limit returns 429 and Retry-After");

  const repeatedPhone = "01198765432";
  let phoneLimited;
  for (let i = 1; i <= 4; i += 1) {
    phoneLimited = await guardOrderSubmission({
      headers: new Headers({ "x-forwarded-for": `192.0.2.${i}` }),
      phone: repeatedPhone,
    });
  }
  assert.equal(phoneLimited?.code, "RATE_LIMIT_PHONE");
  assert.equal(phoneLimited?.status, 429);
  console.log("PASS per-phone rate limit returns 429");
}

main().catch((error) => {
  console.error("FAIL order guard tests:", error);
  process.exitCode = 1;
});
