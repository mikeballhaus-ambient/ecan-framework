/**
 * Host tool registry — register invoke + digest metadata for owned and foreign (e.g. MCP) tools.
 */
import type { ToolResultDigest, ToolResultOffloadClass } from "./tool-result-compact.js";
import { stripServerPrefix } from "./tool-surface.js";
import { formatDigestSummary } from "./digest-summary.js";

export type ProjectAuditArgsResult = {
  mcpToolName: string;
  arguments: Record<string, unknown>;
};

export type RegisteredTool = {
  name: string;
  classifyOffload?: ToolResultOffloadClass;
  buildDigest?: (body: Record<string, unknown>) => ToolResultDigest | undefined;
  digestSummary?: (digest: ToolResultDigest) => string | undefined;
  invoke?: (
    args: Record<string, unknown>,
    ctx: unknown,
  ) => Promise<string> | string;
  projectAuditArgs?: (
    toolName: string,
    args: Record<string, unknown>,
  ) => ProjectAuditArgsResult | null;
};

export type ToolRegistry = {
  readonly tools: Map<string, RegisteredTool>;
};

/** Cited by registration errors and host docs (vendor + WSL mirror paths). */
export const ECAN_TOOL_REGISTRY_DOC = "packages/ecan-core/docs/tool-registry.md";

export const ECAN_TOOL_REGISTRATION_ERROR_PREFIX =
  "ecan_tool_registration_missing_digest_handlers";

export function ecanToolRegistrationMissingDigestHandlersMessage(
  toolName: string,
): string {
  return (
    `${ECAN_TOOL_REGISTRATION_ERROR_PREFIX}: tool "${toolName}" must register buildDigest and digestSummary on RegisteredTool. ` +
    `Hosts own digest shaping for every callable tool (including MCP/foreign). ` +
    `See: packages/ecan-core/README.md (Tool registry — reference hosts) and ${ECAN_TOOL_REGISTRY_DOC}.`
  );
}

function assertCallableToolDigestHandlers(tool: RegisteredTool, key: string): void {
  if (typeof tool.invoke !== "function") return;
  const hasBuild = typeof tool.buildDigest === "function";
  const hasSummary = typeof tool.digestSummary === "function";
  if (hasBuild && hasSummary) return;
  throw new Error(ecanToolRegistrationMissingDigestHandlersMessage(key));
}

function normalizeKey(toolName: string): string {
  return stripServerPrefix(toolName.trim());
}

export function createToolRegistry(): ToolRegistry {
  return { tools: new Map() };
}

export function registerTool(reg: ToolRegistry, tool: RegisteredTool): void {
  const key = normalizeKey(tool.name);
  if (!key) return;
  const entry: RegisteredTool = { ...tool, name: key };
  assertCallableToolDigestHandlers(entry, key);
  reg.tools.set(key, entry);
}

export function registerTools(reg: ToolRegistry, tools: RegisteredTool[]): void {
  for (const t of tools) registerTool(reg, t);
}

export function getRegisteredTool(
  reg: ToolRegistry,
  toolName: string,
): RegisteredTool | undefined {
  return reg.tools.get(normalizeKey(toolName));
}

const GENERIC_DIGEST_STRING_MAX_INLINE = 120;

function genericJsonDigest(obj: Record<string, unknown>): ToolResultDigest {
  const digest: ToolResultDigest = {
    ok: obj.ok !== false,
    keys: Object.keys(obj),
  };
  if (typeof obj.error === "string") digest.error = obj.error;
  if (typeof obj.path === "string" && obj.path.trim()) digest.path = obj.path;
  if (typeof obj.url === "string" && obj.url.trim()) digest.url = obj.url;
  const previewParts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === "ok" || k === "error" || k === "path" || k === "url") continue;
    if (typeof v === "string") {
      previewParts.push(
        v.length > GENERIC_DIGEST_STRING_MAX_INLINE
          ? `${k}=[len=${v.length}]`
          : `${k}=${v}`,
      );
    } else if (typeof v === "number" || typeof v === "boolean") {
      previewParts.push(`${k}=${v}`);
    } else if (Array.isArray(v)) previewParts.push(`${k}[${v.length}]`);
  }
  if (previewParts.length) digest.preview = previewParts.join("; ");
  return digest;
}

export function buildDigestForTool(
  reg: ToolRegistry,
  toolName: string,
  fullText: string,
): ToolResultDigest | undefined {
  const trimmed = fullText.trim();
  if (!trimmed) return { note: "empty tool result" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      note: "non-JSON result",
      preview: `len=${trimmed.length}`,
    };
  }
  if (parsed == null || typeof parsed !== "object") {
    return { note: "scalar tool result", preview: String(parsed) };
  }
  const obj = parsed as Record<string, unknown>;
  const tool = getRegisteredTool(reg, toolName);
  if (tool?.buildDigest) {
    const d = tool.buildDigest(obj);
    if (d !== undefined) return d;
  }
  return genericJsonDigest(obj);
}

export function digestSummaryForTool(
  reg: ToolRegistry,
  toolName: string,
  digest: ToolResultDigest | undefined,
): string {
  const tool = getRegisteredTool(reg, toolName);
  if (tool?.digestSummary && digest) {
    const s = tool.digestSummary(digest);
    if (typeof s === "string" && s.trim()) return s.trim();
  }
  return formatDigestSummary(toolName, digest);
}

export async function invokeRegisteredTool(
  reg: ToolRegistry,
  toolName: string,
  args: Record<string, unknown>,
  ctx?: unknown,
): Promise<string> {
  const tool = getRegisteredTool(reg, toolName);
  if (!tool?.invoke) {
    throw new Error(`tool_not_registered:${normalizeKey(toolName)}`);
  }
  return await tool.invoke(args, ctx);
}

export function classifyRegisteredToolOffload(
  reg: ToolRegistry,
  toolName: string,
  fallback: (name: string) => ToolResultOffloadClass,
): ToolResultOffloadClass {
  const tool = getRegisteredTool(reg, toolName);
  if (tool?.classifyOffload) return tool.classifyOffload;
  return fallback(toolName);
}

/** Build a ToolSurfaceAdapter whose digest/classify delegate to the registry. */
export function toolSurfaceAdapterFromRegistry(
  reg: ToolRegistry,
  base: {
    recallToolName: string;
    classifyOffload: (toolName: string) => ToolResultOffloadClass;
    argAuditFamily?: (
      toolName: string,
    ) => "filesystem" | "fetch" | "sql" | null;
  },
): import("./tool-surface.js").ToolSurfaceAdapter {
  return {
    recallToolName: base.recallToolName,
    classifyOffload: (toolName) =>
      classifyRegisteredToolOffload(reg, toolName, base.classifyOffload),
    argAuditFamily: base.argAuditFamily,
    buildDigest: (toolName, fullText) => buildDigestForTool(reg, toolName, fullText),
  };
}