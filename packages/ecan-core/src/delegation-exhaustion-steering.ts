import type { OwmLedgerToolPointerHint, OwmTodoHintLine } from "./owm-neural-memory-hints.js";

/** Final trailing OWM nudge when host spawn budget is gone. */
export const OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED =
  "**Critical: spawn budget exhausted** — Close spawn-related checklist items (completed or cancelled). Continue remaining work yourself with parent tools / remember / submit. Do not call delegate_task again.";

/** Final trailing OWM nudge when a child returned failure or burned its turn budget. */
export const OWM_CRITICAL_CHILD_FINISHED_FAILURE =
  "**Critical: child finished with failure / turn budget** — Treat the child's report as evidence. Do not re-spawn from a new angle unless spawn budget remains and a spawn-related todo is still open. Close that spawn todo when done, then continue parent work.";

const DEFAULT_SPAWN_TODO = /delegate|spawn|child/i;
const SPAWN_BUDGET_EXCEEDED_RE = /error\s*=\s*spawn_budget_exceeded/i;
const CHILD_FAILURE_STATUS_RE = /status\s*=\s*failure/i;
const DELEGATE_TOOL_RE = /^delegate_task$/i;

export type BuildDelegationExhaustionSteeringInput = {
  ledgerPointers?: OwmLedgerToolPointerHint[];
  /**
   * Remaining host spawn slots (`maxSpawns - spawnUsed`).
   * When `0` and `spawnMax > 0` (or `spawnMax` omitted), treat as exhausted.
   */
  spawnRemaining?: number;
  /** Pack `maxSpawns`. When `0` or omitted with no digest signal, do not emit budget-exhausted from counts alone. */
  spawnMax?: number;
  /** Used with `spawnMax` when `spawnRemaining` is omitted. */
  spawnUsed?: number;
  todos?: OwmTodoHintLine[];
  /** Open todo titles that look like spawn/delegate work. */
  spawnTodoPattern?: RegExp;
  /**
   * Optional tool-name filter for spawn tools (default `delegate_task`).
   * Hosts with alternate spawn tool ids may override.
   */
  spawnToolNamePattern?: RegExp;
};

function openTodos(todos: OwmTodoHintLine[]): OwmTodoHintLine[] {
  return todos.filter((t) => t.status !== "done" && t.status !== "cancelled");
}

function resolveSpawnRemaining(input: BuildDelegationExhaustionSteeringInput): number | undefined {
  if (typeof input.spawnRemaining === "number" && Number.isFinite(input.spawnRemaining)) {
    return Math.max(0, Math.floor(input.spawnRemaining));
  }
  if (
    typeof input.spawnMax === "number" &&
    Number.isFinite(input.spawnMax) &&
    typeof input.spawnUsed === "number" &&
    Number.isFinite(input.spawnUsed)
  ) {
    return Math.max(0, Math.floor(input.spawnMax) - Math.floor(input.spawnUsed));
  }
  return undefined;
}

function isSpawnTool(
  toolName: string,
  pattern: RegExp,
): boolean {
  return pattern.test(toolName);
}

function digestShowsSpawnBudgetExceeded(
  pointers: OwmLedgerToolPointerHint[],
  spawnToolRe: RegExp,
): boolean {
  return pointers.some((p) => {
    if (!isSpawnTool(p.toolName, spawnToolRe)) return false;
    const summary = (p.digestSummary ?? "").trim();
    return SPAWN_BUDGET_EXCEEDED_RE.test(summary);
  });
}

function digestShowsChildFailure(
  pointers: OwmLedgerToolPointerHint[],
  spawnToolRe: RegExp,
): boolean {
  return pointers.some((p) => {
    if (!isSpawnTool(p.toolName, spawnToolRe)) return false;
    const summary = (p.digestSummary ?? "").trim();
    return CHILD_FAILURE_STATUS_RE.test(summary);
  });
}

/**
 * Host-agnostic final trailing OWM text when spawn budget is gone or a child
 * finished in failure / turn-budget exhaust. Empty string when no signal.
 * Prefer spawn-budget copy over child-failure when both apply.
 */
export function buildDelegationExhaustionSteering(
  input: BuildDelegationExhaustionSteeringInput,
): string {
  const pointers = input.ledgerPointers ?? [];
  const spawnToolRe = input.spawnToolNamePattern ?? DELEGATE_TOOL_RE;
  const remaining = resolveSpawnRemaining(input);
  const spawnMax =
    typeof input.spawnMax === "number" && Number.isFinite(input.spawnMax)
      ? Math.floor(input.spawnMax)
      : undefined;

  const budgetFromDigest = digestShowsSpawnBudgetExceeded(pointers, spawnToolRe);
  // Counts: remaining 0 with maxSpawns > 0, or host passed spawnRemaining:0 without max.
  const budgetFromCounts =
    remaining === 0 &&
    remaining !== undefined &&
    (typeof spawnMax === "number" ? spawnMax > 0 : typeof input.spawnRemaining === "number");

  const spawnBudgetExhausted = budgetFromDigest || budgetFromCounts;

  if (spawnBudgetExhausted) {
    const spawnRe = input.spawnTodoPattern ?? DEFAULT_SPAWN_TODO;
    const openSpawn = openTodos(input.todos ?? []).some((t) => spawnRe.test(t.title));
    if (openSpawn) {
      return (
        `${OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED} ` +
        "Open spawn/delegate checklist items must be marked completed or cancelled before submit."
      );
    }
    return OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED;
  }

  if (digestShowsChildFailure(pointers, spawnToolRe)) {
    return OWM_CRITICAL_CHILD_FINISHED_FAILURE;
  }

  return "";
}
