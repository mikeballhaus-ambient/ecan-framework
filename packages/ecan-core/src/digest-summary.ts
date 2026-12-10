import type { ToolResultDigest } from "./tool-result-compact.js";

/**
 * @deprecated Unused for clipping — kept for export stability.
 * formatDigestSummary no longer head-truncates evidence.
 */
export const DIGEST_SUMMARY_DEFAULT_MAX = Number.MAX_SAFE_INTEGER;

/**
 * Informative: short file previews should be kept whole in digest.contentPreview.
 * No longer used as a clip budget.
 */
export const DIGEST_SUMMARY_SHORT_CONTENT_MAX = 360;

/**
 * @deprecated Unused for clipping — kept for export stability.
 */
export const DIGEST_SUMMARY_SHORT_LINE_MAX = Number.MAX_SAFE_INTEGER;

/**
 * Default one-line digest summary for Neural memory / pointer actionHint.
 * Hosts/registry may override via RegisteredTool.digestSummary.
 *
 * Compact-not-truncate: never head-clips note/preview/error/entry names.
 */
export function formatDigestSummary(
  toolName: string,
  digest: ToolResultDigest | undefined,
  _opts?: { maxChars?: number },
): string {
  void _opts;
  if (!digest) return toolName;
  if (typeof digest.contentPreview === "string") {
    const path =
      typeof digest.path === "string" && digest.path.trim()
        ? digest.path.trim()
        : typeof digest.url === "string" && digest.url.trim()
          ? digest.url.trim()
          : "";
    const at = path ? ` @${path}` : "";
    const len = digest.contentPreview.length;
    return `${toolName}${at} offloaded len=${len} (register digestSummary on host)`.trim();
  }
  if (typeof digest.entryCount === "number" || Array.isArray(digest.entries)) {
    const n =
      typeof digest.entryCount === "number"
        ? digest.entryCount
        : Array.isArray(digest.entries)
          ? digest.entries.length
          : 0;
    const paths: string[] = [];
    if (Array.isArray(digest.entries)) {
      for (const e of digest.entries) {
        if (!e || typeof e !== "object") continue;
        const row = e as { path?: unknown };
        if (typeof row.path === "string" && row.path.trim()) {
          const base = row.path.trim().split(/[/\\]/).pop() || row.path.trim();
          paths.push(base);
        }
      }
    }
    const pathList = paths.length ? ` [${paths.join(",")}]` : "";
    const note = typeof digest.note === "string" ? digest.note.trim() : "";
    const base =
      `${toolName} dir ${digest.path ?? ""}${pathList} n=${n}${digest.hasMore ? " hasMore" : ""}`.trim();
    return note ? `${base} — ${note}` : base;
  }
  if (Array.isArray(digest.todos)) {
    const titles = digest.todos
      .map((t) => `[${t.status}] ${t.title}`)
      .join("; ");
    return `${toolName} todos=${digest.todos.length}${titles ? ` ${titles}` : ""}`;
  }
  if (typeof digest.preview === "string") {
    const p = digest.preview.trim();
    if (p.length > 240) return `${toolName} ${p.slice(0, 120)}… [preview truncated]`;
    return `${toolName} ${p}`;
  }
  if (typeof digest.note === "string") {
    return `${toolName} ${digest.note}`;
  }
  if (typeof digest.error === "string") {
    return `${toolName} error=${digest.error}`;
  }
  return `${toolName} ok=${digest.ok !== false}`;
}
