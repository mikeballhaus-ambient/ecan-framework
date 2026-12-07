import type {
  McpPresetToolArgRules,
  McpToolArgPolicy,
  ToolSurfaceAdapter,
} from "@ecan-framework/core";
import { defaultToolSurfaceAdapter } from "@ecan-framework/core";

export type McpToolArgAuditInput = {
  mcpServerId: string;
  mcpToolName: string;
  arguments: Record<string, unknown>;
};

export type McpToolArgAuditResult =
  | { ok: true }
  | { ok: false; reason: string; riskCode?: string };

export type McpToolArgAuditOptions = {
  /** Host maps live MCP server UUID → competence id for `rulesByCompetenceId`. */
  resolveCompetenceId?: (mcpServerId: string) => string | undefined;
  /** Optional tool surface (host tool names → filesystem/fetch/sql families). */
  toolSurface?: ToolSurfaceAdapter;
};

function globPatternToRegExp(pattern: string): RegExp {
  let re = "^";
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i]!;
    if (ch === "*" && pattern[i + 1] === "*") {
      re += ".*";
      i += 1;
      continue;
    }
    if (ch === "*") {
      re += "[^/]*";
      continue;
    }
    if (ch === "?") {
      re += ".";
      continue;
    }
    if (/[+^${}()|[\]\\]/.test(ch)) {
      re += `\\${ch}`;
    } else {
      re += ch;
    }
  }
  re += "$";
  return new RegExp(re, "i");
}

function globMatches(pattern: string, value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    return globPatternToRegExp(pattern).test(trimmed);
  } catch {
    return false;
  }
}

function rulesForServer(
  policy: McpToolArgPolicy,
  mcpServerId: string,
  resolveCompetenceId?: (mcpServerId: string) => string | undefined,
): McpPresetToolArgRules | undefined {
  const byId = policy.rulesByMcpServerId?.[mcpServerId];
  if (byId) return byId;
  const competenceId = resolveCompetenceId?.(mcpServerId);
  if (!competenceId) return undefined;
  return policy.rulesByCompetenceId?.[competenceId];
}

function auditFilesystemPath(
  rules: McpPresetToolArgRules,
  pathValue: string,
): McpToolArgAuditResult {
  const path = pathValue.replace(/\\/g, "/");
  for (const pattern of rules.deniedPathGlobs ?? []) {
    if (globMatches(pattern, path)) {
      return {
        ok: false,
        reason: `Filesystem path blocked by policy (${pattern})`,
        riskCode: "mcp_path_denied",
      };
    }
  }
  const allow = rules.allowedPathGlobs;
  if (allow && allow.length > 0) {
    const ok = allow.some((p) => globMatches(p, path));
    if (!ok) {
      return {
        ok: false,
        reason: "Filesystem path not in policy allowlist",
        riskCode: "mcp_path_not_allowed",
      };
    }
  }
  return { ok: true };
}

function auditFetchUrl(
  rules: McpPresetToolArgRules,
  urlValue: string,
): McpToolArgAuditResult {
  const url = urlValue.trim();
  for (const pattern of rules.deniedFetchUrlPatterns ?? []) {
    if (globMatches(pattern, url)) {
      return {
        ok: false,
        reason: `Fetch URL blocked by policy (${pattern})`,
        riskCode: "mcp_fetch_denied",
      };
    }
  }
  const allow = rules.allowedFetchUrlPatterns;
  if (allow && allow.length > 0) {
    const ok = allow.some((p) => globMatches(p, url));
    if (!ok) {
      return {
        ok: false,
        reason: "Fetch URL not in policy allowlist",
        riskCode: "mcp_fetch_not_allowed",
      };
    }
  }
  return { ok: true };
}

function referencedSqlTables(sql: string): string[] {
  const out = new Set<string>();
  const re =
    /\b(?:from|join|into|update|table)\s+[`"[]?([a-zA-Z0-9_]+)[`"\]]?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) {
    out.add(m[1]!.toLowerCase());
  }
  return [...out];
}

function auditSqlQuery(
  rules: McpPresetToolArgRules,
  sql: string,
): McpToolArgAuditResult {
  const normalized = sql.trim();
  for (const pattern of rules.deniedSqlPatterns ?? []) {
    try {
      if (new RegExp(pattern, "i").test(normalized)) {
        return {
          ok: false,
          reason: `SQL blocked by policy pattern (${pattern})`,
          riskCode: "mcp_sql_denied",
        };
      }
    } catch {
      /* ignore invalid regex in config */
    }
  }
  const denied = new Set(
    (rules.deniedSqlTables ?? []).map((t) => t.toLowerCase()),
  );
  if (denied.size > 0) {
    for (const table of referencedSqlTables(normalized)) {
      if (denied.has(table)) {
        return {
          ok: false,
          reason: `SQL references blocked table: ${table}`,
          riskCode: "mcp_sql_table_denied",
        };
      }
    }
  }
  return { ok: true };
}

const FILESYSTEM_READ_TOOLS =
  /^read_(?:file|text_file|multiple_files|media|resource)$/i;
const FETCH_TOOLS = /^fetch$/i;
const SQL_QUERY_TOOLS = /^(?:read_query|write_query|execute|query)$/i;

export function auditMcpToolArguments(
  policy: McpToolArgPolicy,
  input: McpToolArgAuditInput,
  options: McpToolArgAuditOptions = {},
): McpToolArgAuditResult {
  if (!policy.enabled) return { ok: true };
  const rules = rulesForServer(
    policy,
    input.mcpServerId,
    options.resolveCompetenceId,
  );
  if (!rules) return { ok: true };

  const tool = input.mcpToolName.trim();
  const surface = options.toolSurface ?? defaultToolSurfaceAdapter;
  const family =
    surface.argAuditFamily?.(tool) ??
    (FILESYSTEM_READ_TOOLS.test(tool)
      ? "filesystem"
      : FETCH_TOOLS.test(tool)
        ? "fetch"
        : SQL_QUERY_TOOLS.test(tool)
          ? "sql"
          : null);

  if (family === "filesystem") {
    const pathArg =
      input.arguments.path ??
      input.arguments.paths ??
      input.arguments.uri ??
      input.arguments.relativePath ??
      input.arguments.cwd;
    if (typeof pathArg === "string") {
      return auditFilesystemPath(rules, pathArg);
    }
    if (Array.isArray(pathArg)) {
      for (const p of pathArg) {
        if (typeof p !== "string") continue;
        const verdict = auditFilesystemPath(rules, p);
        if (!verdict.ok) return verdict;
      }
    }
    return { ok: true };
  }

  if (family === "fetch") {
    const url =
      input.arguments.url ?? input.arguments.qname ?? input.arguments.name;
    if (typeof url === "string") {
      return auditFetchUrl(rules, url);
    }
    return { ok: true };
  }

  if (family === "sql") {
    const sql = input.arguments.query ?? input.arguments.sql;
    if (typeof sql === "string") {
      return auditSqlQuery(rules, sql);
    }
    return { ok: true };
  }

  return { ok: true };
}
