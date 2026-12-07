import {
  coerceAssurancePolicy,
  isSpawnPolicyExemptTool,
  spawnPolicyFromAssurance,
  toolMatchesSpawnPattern,
  type AssurancePolicy,
} from "@ecan-framework/core";

/** @deprecated Prefer {@link AssurancePolicy}; string still expands to a preset. */
export type AssuranceInput = AssurancePolicy | string;

/** Zero-spawn is an explicit ECAN assurance field, not implied by profile name alone. */
export function isZeroSpawnTopology(policyOrProfile: AssuranceInput): boolean {
  return coerceAssurancePolicy(policyOrProfile).zeroSpawn;
}

export type ToolAuditResult =
  | { ok: true }
  | { ok: false; reason: string; spawnBlocked?: boolean };

export function auditToolCall(
  openAiToolName: string,
  routeKnown: boolean,
  policyOrProfile: AssuranceInput = "standard",
): ToolAuditResult {
  if (!routeKnown) {
    return { ok: false, reason: "Tool not in allowlist" };
  }

  const assurance = coerceAssurancePolicy(policyOrProfile);
  const spawn = spawnPolicyFromAssurance(assurance);

  if (
    spawn.zeroSpawn &&
    !isSpawnPolicyExemptTool(openAiToolName, spawn.exemptPrefixes) &&
    toolMatchesSpawnPattern(openAiToolName, spawn.pattern)
  ) {
    return {
      ok: false,
      reason:
        "Sub-agent and spawn-style tools are disabled for this chat session.",
      spawnBlocked: true,
    };
  }

  return { ok: true };
}

export function auditRagDatasetIds(
  requestedIds: string[],
  allowedIds: string[],
): ToolAuditResult {
  const allowed = new Set(allowedIds);
  for (const id of requestedIds) {
    if (!allowed.has(id)) {
      return { ok: false, reason: `Dataset ${id} not in scope for this agent` };
    }
  }
  return { ok: true };
}
