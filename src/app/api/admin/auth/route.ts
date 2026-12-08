import { NextRequest, NextResponse } from "next/server";

/**
 * Dashboard session endpoint.
 *
 * The owner asked for the dashboard to open without a passcode for now, so this
 * endpoint reports a signed-in session to the dashboard UI while the real gate
 * moves to the private path (`/01098558809`, routed in middleware).
 *
 * When the owner supplies a passcode again, restore the passcode check here:
 * the env var is still `ADMIN_PASSCODE` and the cookie is still `hf_admin_session`.
 */
const NO_STORE = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function GET(_req: NextRequest) {
  return NextResponse.json({ authenticated: true, mode: "open" }, { headers: NO_STORE });
}

export async function POST(_req: NextRequest) {
  return NextResponse.json({ authenticated: true, mode: "open" }, { headers: NO_STORE });
}

export async function DELETE(_req: NextRequest) {
  return NextResponse.json({ authenticated: false }, { headers: NO_STORE });
}
