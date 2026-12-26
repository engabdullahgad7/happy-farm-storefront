/** Browser-side wrapper for persistent admin catalog writes. */

export type SaveMode = "postgres";

export interface PoultrySaveResult {
  mode: SaveMode;
  count: number;
}

async function post(body: unknown): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("network_error");
  }

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(typeof payload.error === "string" ? payload.error : "write_failed");
  }
  if (payload.mode !== "postgres") {
    throw new Error("write_not_persistent");
  }
  return payload;
}

export async function savePoultryBoard(
  updates: Array<{ id: string; priceEgp: number | null; inStock: boolean }>
): Promise<PoultrySaveResult> {
  const payload = await post({ kind: "poultry", updates });
  return {
    mode: "postgres",
    count: typeof payload.count === "number" ? payload.count : updates.length,
  };
}

export async function saveCatalog(input: {
  kind: "product";
  productId: string;
  priceEgp: number | null;
  inStock: boolean;
}): Promise<{ mode: SaveMode }> {
  await post(input);
  return { mode: "postgres" };
}
