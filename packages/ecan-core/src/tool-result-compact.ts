/**
 * Host-owned tool-result compact / offload classification.
 * First-party tools get stateful digests; third-party blobs stay opaque pointers.
 */

export const TOOL_RESULT_OFFLOAD_CLASSES = [
  "inline",
  "opaque",
  "stateful",
] as const;
export type ToolResultOffloadClass =
  (typeof TOOL_RESULT_OFFLOAD_CLASSES)[number];

/**
 * @deprecated Digest JSON is no longer slim-truncated (compact-not-truncate).
 * Kept for export stability.
 */
export const TOOL_RESULT_DIGEST_MAX_CHARS = Number.MAX_SAFE_INTEGER;

export type ToolTodoDigestRow = {
  id: string;
  title: string;
  status: string;
};

export type ToolResultDigest = {
  todos?: ToolTodoDigestRow[];
  addedIds?: string[];
  updatedIds?: string[];
  missingIds?: string[];
  sessionId?: string;
  /** Short note for the model (e.g. empty list). */
  note?: string;
  [key: string]: unknown;
};

import {
  defaultClassifyToolResultOffload,
  defaultToolSurfaceAdapter,
  stripServerPrefix,
  type ToolSurfaceAdapter,
} from "./tool-surface.js";

/** Classify MCP tool for offload policy (host-owned; third-party → opaque). */
export function classifyToolResultOffload(
  toolName: string,
  adapter?: ToolSurfaceAdapter,
): ToolResultOffloadClass {
  const surface = adapter ?? defaultToolSurfaceAdapter;
  return surface.classifyOffload(toolName);
}

/** Pass-through — never slim-truncate todos/titles/entries (compact-not-truncate). */
function clipDigest(
  digest: ToolResultDigest,
  _recallTool: string,
): ToolResultDigest {
  void _recallTool;
  void TOOL_RESULT_DIGEST_MAX_CHARS;
  return digest;
}

function todoRowsFromUnknown(raw: unknown): ToolTodoDigestRow[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const rows: ToolTodoDigestRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.title !== "string") continue;
    rows.push({
      id: o.id,
      title: o.title,
      status: typeof o.status === "string" ? o.status : "pending",
    });
  }
  return rows.length > 0 ? rows : undefined;
}

/**
 * Build an in-band digest from tool JSON so the next hop can act without
 * recalling the full ledger body (e.g. full todo UUIDs after todo_list).
 * When `adapter.buildDigest` is set, that result is preferred (no slim truncate).
 */
export function buildToolResultDigest(
  toolName: string,
  fullText: string,
  adapter?: ToolSurfaceAdapter,
): ToolResultDigest | undefined {
  const surface = adapter ?? defaultToolSurfaceAdapter;
  const recallTool = surface.recallToolName || "memory_ledger_get";

  if (typeof surface.buildDigest === "function") {
    const hostDigest = surface.buildDigest(toolName, fullText);
    if (hostDigest !== undefined) {
      return clipDigest(hostDigest, recallTool);
    }
  }

  if (classifyToolResultOffload(toolName, surface) !== "stateful") {
    return undefined;
  }
  const trimmed = fullText.trim();
  if (!trimmed) return { note: "empty tool result" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      note: `non-JSON result; recall full body via ${recallTool} if needed`,
    };
  }
  if (!parsed || typeof parsed !== "object") {
    return { note: "scalar tool result" };
  }
  const obj = parsed as Record<string, unknown>;
  const base = stripServerPrefix(toolName);
  const digest: ToolResultDigest = {};

  if (typeof obj.sessionId === "string") digest.sessionId = obj.sessionId;
  if (Array.isArray(obj.addedIds)) {
    digest.addedIds = obj.addedIds.filter((x): x is string => typeof x === "string");
  }
  if (Array.isArray(obj.updatedIds)) {
    digest.updatedIds = obj.updatedIds.filter(
      (x): x is string => typeof x === "string",
    );
  }
  if (Array.isArray(obj.missingIds)) {
    digest.missingIds = obj.missingIds.filter(
      (x): x is string => typeof x === "string",
    );
  }

  const todos = todoRowsFromUnknown(obj.todos);
  if (todos) digest.todos = todos;

  if (base === "memory_checkpoint_get" || base === "memory_checkpoint_list") {
    if (typeof obj.turnIndex === "number") digest.turnIndex = obj.turnIndex;
    if (Array.isArray(obj.checkpoints)) {
      digest.checkpointCount = obj.checkpoints.length;
    }
  }
  if (base === "memory_ledger_get") {
    const event = obj.event;
    if (
      event &&
      typeof event === "object" &&
      typeof (event as { id?: unknown }).id === "string"
    ) {
      digest.ledgerEventId = (event as { id: string }).id;
    }
  }
  if (
    base.startsWith("delegation_") &&
    typeof (obj.id ?? obj.delegationId) === "string"
  ) {
    digest.delegationId = String(obj.id ?? obj.delegationId);
  }

  if (
    !digest.todos &&
    !digest.addedIds &&
    !digest.updatedIds &&
    !digest.missingIds &&
    !digest.delegationId &&
    digest.checkpointCount == null &&
    !digest.ledgerEventId
  ) {
    digest.note = `stateful tool result; keys omitted — recall via ${recallTool}`;
  }

  return clipDigest(digest, recallTool);
}
