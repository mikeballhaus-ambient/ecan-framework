import { z } from "zod";

/** Per-preset rules audited at P4 before `tools/call`. */
export const McpPresetToolArgRulesSchema = z.object({
  deniedPathGlobs: z.array(z.string().min(1)).max(32).optional(),
  allowedPathGlobs: z.array(z.string().min(1)).max(32).optional(),
  deniedFetchUrlPatterns: z.array(z.string().min(1)).max(32).optional(),
  allowedFetchUrlPatterns: z.array(z.string().min(1)).max(32).optional(),
  deniedSqlTables: z.array(z.string().min(1)).max(32).optional(),
  deniedSqlPatterns: z.array(z.string().min(1)).max(16).optional(),
});
export type McpPresetToolArgRules = z.infer<typeof McpPresetToolArgRulesSchema>;

export const McpToolArgPolicySchema = z.object({
  enabled: z.boolean().default(true),
  /** Keys: host competence ids (e.g. `acme.preset.filesystem.v1`). */
  rulesByCompetenceId: z
    .record(McpPresetToolArgRulesSchema)
    .optional()
    .default({}),
  /** Optional override by live `mcp_servers.id` (UUID). */
  rulesByMcpServerId: z
    .record(McpPresetToolArgRulesSchema)
    .optional()
    .default({}),
});
export type McpToolArgPolicy = z.infer<typeof McpToolArgPolicySchema>;