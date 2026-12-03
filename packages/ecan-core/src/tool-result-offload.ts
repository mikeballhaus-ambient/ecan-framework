import type {
  ToolResultDigest,
  ToolResultOffloadClass,
} from "./tool-result-compact.js";

/** Legacy hybrid threshold (inline mode only / tests); ECAN hybrid uses always-pointer. */
export const MCP_TOOL_RESULT_INLINE_MAX_CHARS = 768;

/** Short hint in tool pointer JSON (not full body — recall via memory_ledger_get). */
export const MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS = 120;

export const TOOL_RESULT_OFFLOAD_MODES = ["inline", "pointer", "hybrid"] as const;
export type ToolResultOffloadMode = (typeof TOOL_RESULT_OFFLOAD_MODES)[number];

export type ToolResultPointerPayload = {
  owmLedgerId: string;
  tool: string;
  ok: boolean;
  byteLen: number;
  actionHint: string;
  recallTool: "memory_ledger_get";
  /** Host offload class — stateful tools may include `digest`. */
  offloadClass?: ToolResultOffloadClass;
  /**
   * Compact in-band state for the next hop (e.g. full todo UUIDs).
   * Full body remains in the ledger; use memory_ledger_get only when needed.
   */
  digest?: ToolResultDigest;
};

/** Canonical compact tool `role` message body for neural-memory / ECAN. */
export function buildToolResultPointerPayload(input: {
  ledgerEventId: string;
  toolName: string;
  ok: boolean;
  byteLen: number;
  actionHint: string;
  offloadClass?: ToolResultOffloadClass;
  digest?: ToolResultDigest;
}): ToolResultPointerPayload {
  const hint = input.actionHint.trim();
  const max = MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS;
  const actionHint =
    hint.length <= max ? hint : `${hint.slice(0, max - 1)}…`;
  const payload: ToolResultPointerPayload = {
    owmLedgerId: input.ledgerEventId,
    tool: input.toolName,
    ok: input.ok,
    byteLen: input.byteLen,
    actionHint,
    recallTool: "memory_ledger_get",
  };
  if (input.offloadClass) payload.offloadClass = input.offloadClass;
  if (input.digest) payload.digest = input.digest;
  return payload;
}

export function formatToolResultPointerMessage(
  payload: ToolResultPointerPayload,
): string {
  return JSON.stringify(payload);
}

/** Compact `function.arguments` for offloaded assistant `tool_calls`. */
export function buildToolCallPointerArguments(input: {
  owmLedgerId: string;
  toolCallId: string;
  actionHint: string;
}): string {
  const hint = input.actionHint.trim();
  const max = MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS;
  const actionHint =
    hint.length <= max ? hint : `${hint.slice(0, max - 1)}…`;
  return JSON.stringify({
    owmLedgerId: input.owmLedgerId,
    toolCallId: input.toolCallId,
    recallTool: "memory_ledger_get" as const,
    actionHint,
  });
}