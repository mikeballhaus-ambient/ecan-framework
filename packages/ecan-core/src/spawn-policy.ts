import type { AssurancePolicy } from "./assurance-policy.js";

/**
 * Tool-name substrings treated as generic orchestration/spawn primitives.
 * Shared by P4 tool audit and OWM pre-commit (single source — avoid drift).
 */
export const DEFAULT_SPAWN_TOOL_PATTERN =
  /(?:^|[\s_-])(spawn|subagent|sub-agent|delegate_agent|create_worker|fork_agent|child_session|delegate_task)(?:[\s_-]|$)/i;

export type SpawnPolicy = {
  zeroSpawn: boolean;
  pattern: RegExp;
  exemptPrefixes: string[];
};

export function spawnPolicyFromAssurance(
  assurance: AssurancePolicy,
  pattern: RegExp = DEFAULT_SPAWN_TOOL_PATTERN,
): SpawnPolicy {
  return {
    zeroSpawn: assurance.zeroSpawn,
    pattern,
    exemptPrefixes: [...assurance.spawnExemptToolPrefixes],
  };
}

export function isSpawnPolicyExemptTool(
  openAiToolName: string,
  exemptPrefixes: string[],
): boolean {
  const parts = openAiToolName.split("__");
  const mcpTool = parts.length > 1 ? parts[parts.length - 1]! : openAiToolName;
  return exemptPrefixes.some((p) => mcpTool.startsWith(p));
}

export function toolMatchesSpawnPattern(
  openAiToolName: string,
  pattern: RegExp = DEFAULT_SPAWN_TOOL_PATTERN,
): boolean {
  return pattern.test(openAiToolName);
}
