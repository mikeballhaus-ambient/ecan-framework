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

/** Max serialized digest chars kept in-band with a pointer. */
export const TOOL_RESULT_DIGEST_MAX_CHARS = 2400;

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

function stripServerPrefix(toolName: string): string {
  const i = toolName.indexOf("__");
  return i >= 0 ? toolName.slice(i + 2) : toolName;
}

/** Classify MCP tool for offload policy (host-owned; third-party → opaque). */
export function classifyToolResultOffload(
  toolName: string,
): ToolResultOffloadClass {
  const base = stripServerPrefix(toolName);
  switch (base) {
    case "todo_list":
    case "todo_add":
    case "todo_set_status":
    case "todo_remove":
    case "memory_todo_list":
    case "memory_todo_mutate":
    case "memory_checkpoint_list":
    case "memory_checkpoint_get":
    case "memory_ledger_get":
    case "delegation_get":
    case "delegation_request_tab":
    case "delegation_submit_result":
      return "stateful";
    default:
      return "opaque";
  }
}

function clipDigest(digest: ToolResultDigest): ToolResultDigest {
  const json = JSON.stringify(digest);
  if (json.length <= TOOL_RESULT_DIGEST_MAX_CHARS) return digest;
  if (Array.isArray(digest.todos) && digest.todos.length > 0) {
    const slim: ToolResultDigest = {
      ...digest,
      todos: digest.todos.slice(0, 24).map((t) => ({
        id: t.id,
        title:
          t.title.length > 80 ? `${t.title.slice(0, 79)}…` : t.title,
        status: t.status,
      })),
      note:
        digest.todos.length > 24
          ? `digest truncated to 24 of ${digest.todos.length} todos; use memory_ledger_get for full body`
          : digest.note,
    };
    if (JSON.stringify(slim).length <= TOOL_RESULT_DIGEST_MAX_CHARS) {
      return slim;
    }
  }
  return {
    note: "digest omitted (too large); use memory_ledger_get with owmLedgerId",
    updatedIds: digest.updatedIds,
    missingIds: digest.missingIds,
    addedIds: digest.addedIds,
  };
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
 */
export function buildToolResultDigest(
  toolName: string,
  fullText: string,
): ToolResultDigest | undefined {
  if (classifyToolResultOffload(toolName) !== "stateful") return undefined;
  const trimmed = fullText.trim();
  if (!trimmed) return { note: "empty tool result" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      note: "non-JSON result; recall full body via memory_ledger_get if needed",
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
    digest.note = "stateful tool result; keys omitted — recall via memory_ledger_get";
  }

  return clipDigest(digest);
}
