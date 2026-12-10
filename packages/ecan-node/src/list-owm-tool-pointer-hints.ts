import type { OwmLedgerToolPointerHint } from "@ecan-framework/core";
import { resolveOwmAgentScope } from "@ecan-framework/core";
import { listOwmLedgerEvents } from "./owm-ledger-store.js";

const DEFAULT_EVENT_TYPES = new Set([
  "tool_result",
  "void_tool_result",
  "mcp_tool_result",
]);

export type ListOwmToolPointerHintsOptions = {
  limit?: number;
  /** Event types that carry offloaded tool bodies (default tool_result / void_tool_result). */
  eventTypes?: string[];
  /** When set, only hints for this host agent scope. */
  agentScope?: string;
};

/**
 * Derive Neural-memory ledger pointer hints from OWM ledger payloads.
 */
export function listOwmToolPointerHints(
  sessionId: string,
  opts: ListOwmToolPointerHintsOptions = {},
): OwmLedgerToolPointerHint[] {
  const limit = opts.limit ?? 24;
  const types = opts.eventTypes?.length
    ? new Set(opts.eventTypes)
    : DEFAULT_EVENT_TYPES;
  const scope =
    opts.agentScope != null && opts.agentScope !== ""
      ? resolveOwmAgentScope(opts.agentScope)
      : undefined;

  const events = listOwmLedgerEvents(
    sessionId,
    Math.max(limit * 2, 48),
    scope,
  );
  const out: OwmLedgerToolPointerHint[] = [];

  for (const ev of events) {
    if (!types.has(ev.eventType)) continue;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(ev.payloadJson || "{}") as Record<string, unknown>;
    } catch {
      continue;
    }
    const toolName =
      typeof payload.toolName === "string"
        ? payload.toolName
        : typeof payload.name === "string"
          ? payload.name
          : "";
    if (!toolName) continue;
    const body =
      typeof payload.body === "string"
        ? payload.body
        : typeof payload.fullText === "string"
          ? payload.fullText
          : "";
    const ok = payload.ok !== false;
    const digestSummary =
      typeof payload.digestSummary === "string"
        ? payload.digestSummary
        : undefined;
    const hintAgent = ev.agentScope ?? scope;
    out.push({
      ledgerEventId: ev.id,
      turnIndex: ev.turnIndex,
      toolName,
      ok,
      byteLen: body ? body.length : undefined,
      digestSummary,
      ...(hintAgent ? { agentId: hintAgent } : {}),
    });
    if (out.length >= limit) break;
  }

  return out.reverse();
}