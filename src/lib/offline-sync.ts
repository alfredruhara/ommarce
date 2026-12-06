import { supabase } from "@/integrations/supabase/client";

export type PendingMutation = {
  id: string;
  table: string;
  type: "insert" | "update" | "delete";
  rows?: unknown[];
  row?: unknown;
  rowId?: string;
  ids?: string[];
};

export type MutationDraft = Omit<PendingMutation, "id">;

const QUEUE_KEY = "ommarce-offline-mutations";
const CACHE_PREFIX = "ommarce-table-cache:";

function storage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Protected records never reuse a previous account's browser cache.
export function readCachedRows<T>(_table: string): T[] { return []; }
export function writeCachedRows<T>(_table: string, _rows: T[]) {}
export function readPendingMutations(): PendingMutation[] { return []; }
export function writePendingMutations(_mutations: PendingMutation[]) {}

export function isNetworkFailure(error: unknown) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (!error || typeof error !== "object") return false;
  const candidate = error as { message?: unknown; status?: unknown };
  const message = String(candidate.message ?? "").toLowerCase();
  return (
    candidate.status === 0 ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("offline") ||
    message.includes("connection") ||
    message.includes("timeout")
  );
}

export async function applyMutation(mutation: PendingMutation) {
  // Supabase's table names are dynamic because the provider maps several business tables.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = supabase.from(mutation.table as never) as any;
  if (mutation.type === "insert") return table.insert(mutation.rows ?? []);
  if (mutation.type === "update") {
    return table.update(mutation.row ?? {}).eq("id", mutation.rowId);
  }
  return table.delete().in("id", mutation.ids ?? []);
}

export function createMutation(draft: MutationDraft): PendingMutation {
  return {
    ...draft,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };
}
