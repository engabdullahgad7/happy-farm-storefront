import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";

export const ADMIN_COOKIE = "hf_admin_session";
export const SESSION_SECONDS = 8 * 60 * 60;

function secret(): string | null {
  const key = process.env.ADMIN_SESSION_SECRET;
  return key && key.length >= 32 && process.env.ADMIN_PASSCODE ? key : null;
}

function signature(expiry: string, key: string): string {
  // Changing the passcode also invalidates existing sessions.
  return createHmac("sha256", key).update(`${expiry}:${process.env.ADMIN_PASSCODE}`).digest("hex");
}

export function makeAdminSession(): string | null {
  const key = secret();
  if (!key) return null;
  const expiry = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${expiry}.${signature(expiry, key)}`;
}

export function isAdmin(request: NextRequest): boolean {
  const key = secret();
  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  if (!key || !token) return false;
  const parts = token.split(".");
  if (parts.length !== 2 || !/^\d+$/.test(parts[0]) || !/^[a-f0-9]{64}$/.test(parts[1])) return false;
  const expiry = Number(parts[0]);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() / 1000 || expiry > Date.now() / 1000 + SESSION_SECONDS) return false;
  const expected = Buffer.from(signature(parts[0], key), "hex");
  return timingSafeEqual(expected, Buffer.from(parts[1], "hex"));
}

export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === request.headers.get("host"); } catch { return false; }
}
