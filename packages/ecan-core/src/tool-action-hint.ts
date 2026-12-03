import { MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS } from "./tool-result-offload.js";

function truncateHint(text: string): string {
  const hint = text.replace(/\s+/g, " ").trim();
  const max = MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS;
  if (!hint) return "";
  return hint.length <= max ? hint : `${hint.slice(0, max - 1)}…`;
}

function stripServerPrefix(toolName: string): string {
  const i = toolName.indexOf("__");
  return i >= 0 ? toolName.slice(i + 2) : toolName;
}

function parseArgsJson(argsJson: string | undefined): Record<string, unknown> {
  const raw = argsJson?.trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function pathFromArgs(args: Record<string, unknown>): string | undefined {
  const p =
    args.path ??
    args.file_path ??
    args.filePath ??
    args.uri ??
    args.target;
  if (typeof p === "string" && p.trim()) return p.trim();
  if (Array.isArray(args.paths) && typeof args.paths[0] === "string") {
    return args.paths[0].trim();
  }
  return undefined;
}

function lineCountFromContent(content: unknown): number | undefined {
  if (typeof content !== "string" || !content.length) return undefined;
  return content.split(/\r?\n/).length;
}

const FS_READ = /^read_(?:file|text_file|multiple_files|media|resource)$/i;
const FS_WRITE =
  /^(?:write|create)_(?:file|text_file|text|media)$/i;
const FS_EDIT = /^edit_(?:file|text_file|text)$/i;

function hintForTodoTool(base: string, args: Record<string, unknown>): string | undefined {
  switch (base) {
    case "todo_list":
      return "listed session todos";
    case "todo_add": {
      const items = args.items;
      const n = Array.isArray(items) ? items.length : 0;
      return n > 0 ? `add ${n} todo${n === 1 ? "" : "s"}` : "add todos";
    }
    case "todo_set_status": {
      const updates = args.updates;
      const n = Array.isArray(updates) ? updates.length : 0;
      return n > 0 ? `set status on ${n} todo${n === 1 ? "" : "s"}` : "set todo status";
    }
    case "todo_remove": {
      if (args.cancelAllOpen === true) return "cancel all open todos";
      const ids = args.ids;
      const n = Array.isArray(ids) ? ids.length : 0;
      return n > 0 ? `remove ${n} todo${n === 1 ? "" : "s"}` : "remove todos";
    }
    default:
      return undefined;
  }
}

/** Compact hint from tool name + request arguments (assistant `tool_calls` or pre-run). */
export function buildToolRequestActionHint(
  toolName: string,
  argsJson?: string,
): string {
  const base = stripServerPrefix(toolName);
  const args = parseArgsJson(argsJson);

  const todoHint = hintForTodoTool(base, args);
  if (todoHint) return truncateHint(todoHint);

  const path = pathFromArgs(args);
  if (path && FS_READ.test(base)) {
    return truncateHint(`read ${path}`);
  }
  if (path && (FS_WRITE.test(base) || FS_EDIT.test(base))) {
    const lines = lineCountFromContent(args.content ?? args.text);
    if (lines !== undefined) {
      return truncateHint(`wrote ${path} (${lines} lines)`);
    }
    return truncateHint(`wrote ${path}`);
  }
  if (path) {
    return truncateHint(`${base} ${path}`);
  }

  if (base === "memory_ledger_get" && typeof args.owmLedgerId === "string") {
    return truncateHint(`recall ledger ${args.owmLedgerId.slice(0, 8)}…`);
  }

  const keys = Object.keys(args).filter((k) => k !== "sessionId");
  if (keys.length === 0) return truncateHint(base);
  return truncateHint(`${base} (${keys.slice(0, 3).join(", ")})`);
}

/** Hint for tool **results** (pointer); prefers parsed args, else one-line result text. */
export function buildToolResultActionHint(input: {
  toolName: string;
  toolArgs?: Record<string, unknown>;
  fullText?: string;
}): string {
  const base = stripServerPrefix(input.toolName);
  const fromArgs = input.toolArgs;
  if (fromArgs && Object.keys(fromArgs).length > 0) {
    const todoHint = hintForTodoTool(base, fromArgs);
    if (todoHint) return truncateHint(todoHint);
    const path = pathFromArgs(fromArgs);
    if (path && FS_READ.test(base)) return truncateHint(`read ${path}`);
    if (path && (FS_WRITE.test(base) || FS_EDIT.test(base))) {
      const lines = lineCountFromContent(fromArgs.content ?? fromArgs.text);
      if (lines !== undefined) return truncateHint(`wrote ${path} (${lines} lines)`);
      return truncateHint(`wrote ${path}`);
    }
  }

  const oneLine = (input.fullText ?? "").replace(/\s+/g, " ").trim();
  if (!oneLine) return truncateHint(base);

  if (FS_READ.test(base)) {
    const m = oneLine.match(/"path"\s*:\s*"([^"]+)"/) ?? oneLine.match(/^\/[^\s]+/);
    if (m) return truncateHint(`read ${m[1] ?? m[0]}`);
  }

  return truncateHint(oneLine);
}