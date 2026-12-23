import { NextRequest, NextResponse } from "next/server";
import { POLICY_VERSION } from "@/components/analytics/consent";
import {
  isSameOriginRequest,
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_MAX_AGE,
  createAnalyticsConsentToken,
  hasValidAnalyticsConsent,
} from "@/server/consentToken";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const MAX_BODY_BYTES = 2048;

async function readLimitedText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function GET(request: NextRequest) {
  return NextResponse.json(
    { granted: hasValidAnalyticsConsent(request, POLICY_VERSION) },
    { headers: NO_STORE }
  );
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: NO_STORE });
  }
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers: NO_STORE });
  }

  let body: { granted?: unknown; policyVersion?: unknown };
  try {
    const raw = await readLimitedText(request);
    if (raw === null) {
      return NextResponse.json({ error: "payload_too_large" }, { status: 413, headers: NO_STORE });
    }
    body = JSON.parse(raw) as { granted?: unknown; policyVersion?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers: NO_STORE });
  }

  if (typeof body.granted !== "boolean" || body.policyVersion !== POLICY_VERSION) {
    return NextResponse.json({ error: "invalid_consent" }, { status: 400, headers: NO_STORE });
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
  };

  if (!body.granted) {
    response.cookies.set(ANALYTICS_CONSENT_COOKIE, "", { ...cookieOptions, maxAge: 0 });
    return response;
  }

  const token = createAnalyticsConsentToken(POLICY_VERSION);
  if (!token) {
    return NextResponse.json({ error: "consent_signing_unavailable" }, { status: 503, headers: NO_STORE });
  }
  response.cookies.set(ANALYTICS_CONSENT_COOKIE, token, {
    ...cookieOptions,
    maxAge: ANALYTICS_CONSENT_MAX_AGE,
  });
  return response;
}
