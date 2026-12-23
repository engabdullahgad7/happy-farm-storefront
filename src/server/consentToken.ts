import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const ANALYTICS_CONSENT_COOKIE = "hf_analytics_consent";
export const ANALYTICS_CONSENT_MAX_AGE = 180 * 24 * 60 * 60;
const TOKEN_VERSION = "v1";

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

function key(): string | null {
  const value = process.env.ADMIN_SESSION_SECRET;
  return value && value.length >= 32 ? value : null;
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`happy-farm:analytics-consent:${payload}`)
    .digest("base64url");
}

/** Makes a signed, HttpOnly receipt only after the same-origin consent action. */
export function createAnalyticsConsentToken(policyVersion: string, now = Date.now()): string | null {
  const secret = key();
  if (!secret) return null;
  const issuedAt = Math.floor(now / 1000);
  const expiresAt = issuedAt + ANALYTICS_CONSENT_MAX_AGE;
  const payload = `${TOKEN_VERSION}.${issuedAt}.${expiresAt}.${policyVersion}`;
  return `${payload}.${signature(payload, secret)}`;
}

/** Validates the server-side consent receipt. Client localStorage is not trusted here. */
export function hasValidAnalyticsConsent(request: NextRequest, policyVersion: string, now = Date.now()): boolean {
  const secret = key();
  const token = request.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value;
  if (!secret || !token) return false;

  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== TOKEN_VERSION) return false;
  const [version, issuedText, expiresText, tokenPolicy, suppliedSignature] = parts;
  if (tokenPolicy !== policyVersion || !/^\d+$/.test(issuedText) || !/^\d+$/.test(expiresText)) return false;

  const issuedAt = Number(issuedText);
  const expiresAt = Number(expiresText);
  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isSafeInteger(issuedAt) || !Number.isSafeInteger(expiresAt)) return false;
  if (issuedAt > nowSeconds + 60 || expiresAt <= nowSeconds) return false;
  if (expiresAt - issuedAt !== ANALYTICS_CONSENT_MAX_AGE) return false;

  const payload = `${version}.${issuedAt}.${expiresAt}.${tokenPolicy}`;
  const expected = Buffer.from(signature(payload, secret), "base64url");
  const actual = Buffer.from(suppliedSignature, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
