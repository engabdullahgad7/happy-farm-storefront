import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const url = new URL(request.url);
  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (!expected || url.searchParams.get("hub.mode") !== "subscribe" ||
      url.searchParams.get("hub.verify_token") !== expected) {
    return new Response("Forbidden", { status: 403 });
  }
  const challenge = url.searchParams.get("hub.challenge");
  if (challenge === null) return new Response("Missing challenge", { status: 400 });
  return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(request: Request) {
  const secret = process.env.META_APP_SECRET;
  const signature = request.headers.get("x-hub-signature-256");
  if (!secret || !signature || !/^sha256=[0-9a-f]{64}$/i.test(signature)) {
    return new Response("Forbidden", { status: 403 });
  }
  const raw = await request.text();
  const expected = createHmac("sha256", secret).update(raw).digest();
  const provided = Buffer.from(signature.slice(7), "hex");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const event = JSON.parse(raw) as {
      object?: string;
      entry?: Array<{ changes?: Array<{ value?: { statuses?: Array<{ status?: string; errors?: Array<{ code?: number }> }> } }> }>;
    };
    if (event.object === "whatsapp_business_account") {
      for (const entry of event.entry ?? []) for (const change of entry.changes ?? []) {
        for (const status of change.value?.statuses ?? []) {
          // Avoid logging order contents, customer numbers, message IDs, or raw payloads.
          console.info("[whatsapp-webhook] status", status.status, "error_codes", (status.errors ?? []).map((error) => error.code));
        }
      }
    }
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
