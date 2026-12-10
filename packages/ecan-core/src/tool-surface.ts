export type ToolArgAuditFamily = "filesystem" | "fetch" | "sql";

/** Same vocabulary as tool-result-compact (kept here to avoid circular imports). */
export type ToolSurfaceOffloadClass = "inline" | "opaque" | "stateful";

import type { ToolResultDigest } from "./tool-result-compact.js";

/**
 * Host-injectable tool surface — classify offload, recall tool name, optional arg-audit family,
 * optional host digest builder for catalog-specific tool JSON.
 * Defaults cover common MCP-style names; hosts override for their tool catalog.
 */
export interface ToolSurfaceAdapter {
  classifyOffload(toolName: string): ToolSurfaceOffloadClass;
  recallToolName: string;
  argAuditFamily?(toolName: string): ToolArgAuditFamily | null;
  /** Host digest for tool JSON; when present, `buildToolResultDigest` prefers this. */
  buildDigest?(
    toolName: string,
    fullText: string,
  ): ToolResultDigest | undefined;
}

/** Strip `server__` MCP prefix if present. */
export function stripServerPrefix(toolName: string): string {
  const i = toolName.indexOf("__");
  return i >= 0 ? toolName.slice(i + 2) : toolName;
}

const STATEFUL_TOOLS = new Set([
  "todo_list",
  "todo_add",
  "todo_set_status",
  "todo_remove",
  "memory_todo_list",
  "memory_todo_mutate",
  "memory_checkpoint_list",
  "memory_checkpoint_get",
  "delegation_get",
  "delegation_request_tab",
  "delegation_submit_result",
]);

/** Ledger recall must stay model-inline — pointer-offloading hides the recalled body. */
const INLINE_TOOLS = new Set(["memory_ledger_get"]);

/** Default classifier for the built-in stateful tool-name set (pre-0.2.0 switch behavior). */
export function defaultClassifyToolResultOffload(
  toolName: string,
): ToolSurfaceOffloadClass {
  const base = stripServerPrefix(toolName);
  if (INLINE_TOOLS.has(base)) return "inline";
  return STATEFUL_TOOLS.has(base) ? "stateful" : "opaque";
}

export const defaultToolSurfaceAdapter: ToolSurfaceAdapter = {
  classifyOffload: defaultClassifyToolResultOffload,
  recallToolName: "memory_ledger_get",
  argAuditFamily(toolName: string): ToolArgAuditFamily | null {
    const base = stripServerPrefix(toolName);
    if (
      /^read_(?:file|text_file|multiple_files|media|resource|path)$/i.test(base) ||
      /^(?:write_fixture|write_persist|read_persist|hash_file|grep_files|run_terminal)$/i.test(
        base,
      )
    ) {
      return "filesystem";
    }
    if (/^(?:fetch|http_request|dns_query)$/i.test(base)) return "fetch";
    if (/^(?:read_query|write_query|execute|query)$/i.test(base)) return "sql";
    return null;
  },
};
