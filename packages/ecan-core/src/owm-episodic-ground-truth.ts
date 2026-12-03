/**
 * Episodic snapshots may claim tools ran; host `toolNamesUsed` is ground truth.
 */

const TOOLS_USED_LINE = /^-?\s*Tools used:\s*(.+)/im;
const ACTIONS_TOOL_LINE =
  /^-?\s*Actions taken:.*(?:Session_[a-z0-9_]+__|todo_|memory_)/im;

/** True when episodic text asserts MCP/tools ran (not explicitly "none"). */
export function episodicImpliesToolUse(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const toolsLine = t.match(TOOLS_USED_LINE);
  if (toolsLine) {
    const rest = toolsLine[1]!.trim().toLowerCase();
    if (!rest || /^none\b/.test(rest)) return false;
    return true;
  }
  if (/\bTools OK:\s*\S/i.test(t)) return true;
  if (ACTIONS_TOOL_LINE.test(t)) return true;
  return false;
}

function stripFalseToolClaims(text: string): string {
  return text
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => !TOOLS_USED_LINE.test(line.trim()))
    .filter((line) => !ACTIONS_TOOL_LINE.test(line.trim()))
    .join("\n")
    .trim();
}

const NO_TOOLS_LINE =
  "- Tools: none (host recorded no successful MCP calls this turn).";

/**
 * When `toolNamesUsed` is empty but episodic claims tools, strip tool fiction and add host fact.
 */
export function reconcileMemoryBodyWithToolNames(
  memoryBody: string,
  toolNamesUsed: string[],
): string {
  const body = memoryBody.trim();
  if (!body || toolNamesUsed.length > 0) return body;
  if (!episodicImpliesToolUse(body)) return body;
  const stripped = stripFalseToolClaims(body);
  const lines = stripped ? [stripped, NO_TOOLS_LINE] : [NO_TOOLS_LINE];
  return lines.join("\n");
}