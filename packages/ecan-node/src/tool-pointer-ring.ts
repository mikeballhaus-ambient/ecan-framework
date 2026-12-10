import type { OwmLedgerToolPointerHint } from "@ecan-framework/core";

export type ToolPointerRing = {
  record(sessionKey: string, hint: OwmLedgerToolPointerHint): void;
  list(sessionKey: string): OwmLedgerToolPointerHint[];
  clear(sessionKey: string): void;
};

/**
 * Process-scoped store of offload pointer hints (write-through of ledger digests).
 * Hosts use sessionKey = run id or OWM session id.
 *
 * Digests are retained for the session lifetime by default (`maxPerKey` unset).
 * Set `maxPerKey` only for tests / bounded caches — production hosts should omit it.
 */
export function createToolPointerRing(opts?: {
  maxPerKey?: number;
}): ToolPointerRing {
  const max =
    typeof opts?.maxPerKey === "number" && opts.maxPerKey > 0
      ? opts.maxPerKey
      : Number.POSITIVE_INFINITY;
  const byKey = new Map<string, OwmLedgerToolPointerHint[]>();

  return {
    record(sessionKey, hint) {
      if (!sessionKey) return;
      const list = byKey.get(sessionKey) ?? [];
      list.push(hint);
      while (Number.isFinite(max) && list.length > max) list.shift();
      byKey.set(sessionKey, list);
    },
    list(sessionKey) {
      return [...(byKey.get(sessionKey) ?? [])];
    },
    clear(sessionKey) {
      byKey.delete(sessionKey);
    },
  };
}
