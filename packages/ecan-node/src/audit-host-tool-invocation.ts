import {
  McpToolArgPolicySchema,
  coerceAssurancePolicy,
  getRegisteredTool,
  type AssurancePolicy,
  type McpToolArgPolicy,
  type ToolRegistry,
  type ToolSurfaceAdapter,
  defaultToolSurfaceAdapter,
} from "@ecan-framework/core";
import { auditToolCall, type ToolAuditResult } from "./p4-tool-audit.js";
import {
  auditMcpToolArguments,
  type McpToolArgAuditResult,
} from "./mcp-tool-arg-audit.js";

export type HostToolAuditVerdict =
  | { ok: true; skipped?: boolean }
  | {
      ok: false;
      error: "ecan_refused";
      reason: string;
      surface: "tool" | "args" | "spawn" | "memory";
      riskCode?: string;
      spawnBlocked?: boolean;
      assuranceProfile: string;
      assurancePolicyId: string;
      zeroSpawn: boolean;
    };

export type AuditHostToolInvocationInput = {
  toolName: string;
  args: Record<string, unknown>;
  policy: AssurancePolicy | string;
  routeKnown: boolean;
  /** When false, skip arg audit. */
  argPolicy?: McpToolArgPolicy | Record<string, unknown>;
  mcpServerId?: string;
  resolveCompetenceId?: (mcpServerId: string) => string | undefined;
  toolSurface?: ToolSurfaceAdapter;
  registry?: ToolRegistry;
  /**
   * Optional host spawn / extra gate before arg audit.
   * Return a deny verdict to short-circuit; omit/return ok to continue.
   */
  preArgAudit?: () => HostToolAuditVerdict | void;
  /** Optional host gate after allowlist, before args (e.g. zeroSpawn for delegate). */
  afterToolAudit?: (toolAudit: ToolAuditResult) => HostToolAuditVerdict | void;
};

function claimFields(policy: AssurancePolicy) {
  return {
    assuranceProfile: policy.id,
    assurancePolicyId: policy.id,
    zeroSpawn: policy.zeroSpawn,
  };
}

/**
 * Ordered P4 host tool invocation audit: allowlist/spawn pattern → optional host
 * hooks → MCP arg policy (using registry.projectAuditArgs when present).
 */
export function auditHostToolInvocation(
  input: AuditHostToolInvocationInput,
): HostToolAuditVerdict {
  const policy = coerceAssurancePolicy(input.policy);
  const name = input.toolName;
  const adapter = input.toolSurface ?? defaultToolSurfaceAdapter;

  if (input.preArgAudit) {
    const early = input.preArgAudit();
    if (early && !early.ok) return early;
  }

  const toolAudit = auditToolCall(name, input.routeKnown, policy);
  if (!toolAudit.ok) {
    return {
      ok: false,
      error: "ecan_refused",
      reason: toolAudit.reason,
      surface: toolAudit.spawnBlocked ? "spawn" : "tool",
      spawnBlocked: toolAudit.spawnBlocked,
      ...claimFields(policy),
    };
  }

  if (input.afterToolAudit) {
    const mid = input.afterToolAudit(toolAudit);
    if (mid && !mid.ok) return mid;
  }

  const rawArgPolicy = input.argPolicy ?? {};
  const argPolicy = McpToolArgPolicySchema.parse(rawArgPolicy);
  if (argPolicy.enabled === false) {
    return { ok: true };
  }

  let mapped: { mcpToolName: string; arguments: Record<string, unknown> } | null =
    null;
  if (input.registry) {
    const tool = getRegisteredTool(input.registry, name);
    if (tool?.projectAuditArgs) {
      mapped = tool.projectAuditArgs(name, input.args);
    }
  }

  if (mapped) {
    const argAudit: McpToolArgAuditResult = auditMcpToolArguments(
      argPolicy,
      {
        mcpServerId: input.mcpServerId ?? "host",
        mcpToolName: mapped.mcpToolName,
        arguments: mapped.arguments,
      },
      {
        resolveCompetenceId: input.resolveCompetenceId,
        toolSurface: adapter,
      },
    );
    if (!argAudit.ok) {
      return {
        ok: false,
        error: "ecan_refused",
        reason: argAudit.reason,
        surface: "args",
        riskCode: argAudit.riskCode,
        ...claimFields(policy),
      };
    }
  }

  return { ok: true };
}

/** Model-facing refuse JSON (includes host claim fields when present on verdict). */
export function refuseHostToolPayload(
  verdict: Extract<HostToolAuditVerdict, { ok: false }>,
): string {
  return JSON.stringify(
    {
      ok: false,
      error: verdict.error,
      detail: verdict.reason,
      reason: verdict.reason,
      code: verdict.riskCode ?? verdict.surface,
      surface: verdict.surface,
      riskCode: verdict.riskCode,
      spawnBlocked: verdict.spawnBlocked,
      assuranceProfile: verdict.assuranceProfile,
      assurancePolicyId: verdict.assurancePolicyId,
      zeroSpawn: verdict.zeroSpawn,
    },
    null,
    2,
  );
}
