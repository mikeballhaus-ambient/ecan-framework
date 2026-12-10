/** Default agent scope for single-agent companion hosts (matches OWM todos). */
export const OWM_DEFAULT_AGENT_SCOPE = "companion";

/** Logical OWM partition: one session UUID + agent scope string. */
export type OwmSessionScope = {
  sessionId: string;
  agentScope?: string;
};

/**
 * Normalize host agent scope. Empty/omitted → `OWM_DEFAULT_AGENT_SCOPE`.
 * Multi-agent hosts pass explicit ids (e.g. `root`, `root.child1`, …).
 */
export function resolveOwmAgentScope(agentScope?: string | null): string {
  const t = (agentScope ?? "").trim();
  return t || OWM_DEFAULT_AGENT_SCOPE;
}

/** Defense-in-depth filter when hosts preload checkpoint lists. */
export function filterCheckpointsByAgentScope<T extends { agentScope?: string }>(
  checkpoints: T[],
  agentScope?: string | null,
): T[] {
  const want = resolveOwmAgentScope(agentScope);
  return checkpoints.filter((cp) => resolveOwmAgentScope(cp.agentScope) === want);
}