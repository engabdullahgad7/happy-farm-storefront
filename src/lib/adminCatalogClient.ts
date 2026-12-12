/**
 * Browser-side wrapper for the admin catalog writes.
 *
 * The dashboard used to call the Postgres layer directly, which dragged `pg`
 * (and `tls`/`net`/`crypto`) into the client bundle and broke the build. It now
 * talks to `/api/admin/catalog`; the connection string never leaves the server.
 *
 * Both functions resolve instead of throwing: a failed save must not leave the
 * dashboard spinner stuck. The caller checks `mode` — `"postgres"` means it
 * reached the database, `"local"` means it only reached localStorage.
 */

export type SaveMode = "postgres" | "local";

export interface PoultrySaveResult {
  mode: SaveMode;
  count: number;
}

async function post(body: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function savePoultryBoard(
  updates: Array<{ id: string; priceEgp: number | null; inStock: boolean }>
): Promise<PoultrySaveResult> {
  const json = await post({ kind: "poultry", updates });
  if (!json) return { mode: "local", count: updates.length };
  // The server still reports the legacy "neon" tag; normalise it here so the
  // UI copy never mentions a provider we no longer use.
  const mode: SaveMode = json.mode === "local" ? "local" : "postgres";
  return {
    mode,
    count: typeof json.count === "number" ? json.count : updates.length,
  };
}

export async function saveCatalog(input: {
  kind: "product";
  productId: string;
  priceEgp: number | null;
  inStock: boolean;
}): Promise<{ mode: SaveMode }> {
  const json = await post(input);
  if (!json) return { mode: "local" };
  return { mode: json.mode === "local" ? "local" : "postgres" };
}
