import type { OwmLedgerToolPointerHint, OwmTodoHintLine } from "./owm-neural-memory-hints.js";

/** One evidence→todo lag family (hosts register a small set — not per-pack essays). */
export type ChecklistLagFamily = {
  id: string;
  /** Open todo titles that belong to this family. */
  todoPattern: RegExp;
  /** Only these toolNames count as evidence (omit = any tool). */
  evidenceToolNamePattern?: RegExp;
  /**
   * Digest must match when set. Omit to treat any non-empty digest (with requireOk)
   * as evidence — useful for successful delegate_task / remember.
   */
  evidenceDigestPattern?: RegExp;
  /** When true (default), pointer.ok must be true. */
  requireOk?: boolean;
  /**
   * Skip this family while any open todo title matches (e.g. late remember todos
   * should not lag while spawn/delegate steps are still open).
   */
  suppressWhenOpenTodoPattern?: RegExp;
};

export type BuildChecklistOffloadSteeringInput = {
  todos: OwmTodoHintLine[];
  latestPointer?: OwmLedgerToolPointerHint;
  /**
   * Optional full (or recent) offload set for evidence scan.
   * When omitted, only `latestPointer` is considered.
   */
  ledgerPointers?: OwmLedgerToolPointerHint[];
  /**
   * Preferred: ordered lag families. First matching lag wins the close-out line.
   * When omitted, legacy shopping fields below are mapped into one shopping family.
   */
  lagFamilies?: ChecklistLagFamily[];
  /** Matches open todo titles that require spawn/delegate before submit. */
  spawnTodoPattern?: RegExp;
  /**
   * Legacy: open shopping/grant todos. Mapped into a shopping lag family when
   * `lagFamilies` is omitted.
   */
  shoppingTodoPattern?: RegExp;
  /**
   * Legacy: digests that prove shopping/grant evidence.
   * Default requires structured markers (`GRANT "…"` / `hole GRANT`).
   */
  evidenceDigestPattern?: RegExp;
  /**
   * Legacy: only these toolNames count as shopping evidence sources.
   */
  evidenceToolNamePattern?: RegExp;
  /** Prefix for each steering line (default `[Host]`). */
  hostPrefix?: string;
  /** Host checklist tool name in lag copy (default `todo tool`). */
  todoToolName?: string;
};

/** Structured grant markers — avoids matching prose like "note the grant". */
export const DEFAULT_EVIDENCE_DIGEST_PATTERN =
  /(?:hole\s+)?GRANT\s*["“]|:\s*(?:hole\s+)?GRANT\b/i;

const DEFAULT_SHOPPING_TODO =
  /shop|request.?tool|grant|catalog.?expand|call.?if.?grant/i;

function openTodos(todos: OwmTodoHintLine[]): OwmTodoHintLine[] {
  return todos.filter((t) => t.status !== "done" && t.status !== "cancelled");
}

function pointersForEvidence(
  input: BuildChecklistOffloadSteeringInput,
): OwmLedgerToolPointerHint[] {
  if (input.ledgerPointers && input.ledgerPointers.length > 0) {
    return input.ledgerPointers;
  }
  return input.latestPointer ? [input.latestPointer] : [];
}

function resolveLagFamilies(
  input: BuildChecklistOffloadSteeringInput,
): ChecklistLagFamily[] {
  if (input.lagFamilies && input.lagFamilies.length > 0) {
    return input.lagFamilies;
  }
  return [
    {
      id: "shopping",
      todoPattern: input.shoppingTodoPattern ?? DEFAULT_SHOPPING_TODO,
      evidenceToolNamePattern: input.evidenceToolNamePattern,
      evidenceDigestPattern:
        input.evidenceDigestPattern ?? DEFAULT_EVIDENCE_DIGEST_PATTERN,
      requireOk: true,
    },
  ];
}

function familyHasEvidence(
  family: ChecklistLagFamily,
  pointers: OwmLedgerToolPointerHint[],
): boolean {
  const requireOk = family.requireOk !== false;
  return pointers.some((p) => {
    if (requireOk && !p.ok) return false;
    if (family.evidenceToolNamePattern && !family.evidenceToolNamePattern.test(p.toolName)) {
      return false;
    }
    const summary = (p.digestSummary ?? "").trim();
    if (!summary) return false;
    if (family.evidenceDigestPattern) {
      return family.evidenceDigestPattern.test(summary);
    }
    return true;
  });
}

export type ChecklistLagMatch = {
  family: ChecklistLagFamily;
  openMatching: OwmTodoHintLine[];
};

/** Host + tool error copy: id plus full Neural title so agents do not invent parallel ids. */
export function formatChecklistLagTodoRefs(todos: OwmTodoHintLine[]): string {
  if (todos.length === 0) return "(open ids)";
  return todos
    .map((t) => {
      const title = t.title.trim();
      return title ? `${t.id} ("${title}")` : t.id;
    })
    .join(", ");
}

/**
 * First lag family whose open todos still trail ledger evidence for that family.
 */
export function findChecklistLag(
  input: BuildChecklistOffloadSteeringInput,
): ChecklistLagMatch | undefined {
  const open = openTodos(input.todos);
  if (open.length === 0) return undefined;
  const pointers = pointersForEvidence(input);
  for (const family of resolveLagFamilies(input)) {
    if (family.suppressWhenOpenTodoPattern) {
      const blocked = open.some((t) =>
        family.suppressWhenOpenTodoPattern!.test(t.title),
      );
      if (blocked) continue;
    }
    const openMatching = open.filter((t) => family.todoPattern.test(t.title));
    if (openMatching.length === 0) continue;
    if (!familyHasEvidence(family, pointers)) continue;
    return { family, openMatching };
  }
  return undefined;
}

/**
 * True when any registered lag family is lagging (legacy name kept for hosts).
 * With default/legacy input this is shopping/GRANT lag only.
 */
export function checklistLagsDigestEvidence(
  input: BuildChecklistOffloadSteeringInput,
): boolean {
  return findChecklistLag(input) !== undefined;
}

/**
 * Generic checklist + latest-offload steering lines (no host tool names).
 * Hosts wrap with product copy / tool names as needed.
 *
 * When digests prove family evidence but matching todos stay open, emits a
 * checklist-lag nudge and skips spawn-first pressure for that turn.
 */
export function buildChecklistOffloadSteering(
  input: BuildChecklistOffloadSteeringInput,
): string[] {
  const prefix = (input.hostPrefix ?? "[Host]").trim() || "[Host]";
  const parts: string[] = [];
  const latest = input.latestPointer;

  if (latest) {
    const summary = (latest.digestSummary ?? "").trim();
    if (summary) {
      parts.push(
        `${prefix} Latest offload (${latest.toolName}${latest.ok ? "" : ", failed"}): ${summary}.`,
      );
    } else if (!latest.ok) {
      parts.push(
        `${prefix} Latest offload (${latest.toolName}) failed — recall ledger body if needed.`,
      );
    }
  }

  const open = openTodos(input.todos);
  const focus =
    open.find((t) => t.status === "in_progress") ??
    open.find((t) => t.status === "pending");
  const spawnRe = input.spawnTodoPattern ?? /delegate|spawn/i;
  const spawnOpen = open.some((t) => spawnRe.test(t.title));
  const lag = findChecklistLag(input);
  const spawnFamilyLagging = lag?.family.id === "spawn";

  if (lag) {
    const todoTool = input.todoToolName?.trim() || "todo tool";
    const refs = formatChecklistLagTodoRefs(lag.openMatching);
    parts.push(
      `${prefix} Checklist lags tool evidence (${lag.family.id}) — digests already prove this step; close these existing checklist ids: ${refs}. ` +
        `Call ${todoTool} with merge:true and mark only those ids completed (done-when met), then continue pack order. ` +
        `Do not invent new ids or a parallel remember list. Do not advance (more shopping, another spawn, or submit) while they stay open.`,
    );
  } else if (spawnOpen && !spawnFamilyLagging) {
    // Only push spawn-forward when children are not already evidenced.
    parts.push(
      `${prefix} Open checklist includes delegate/spawn — finish that step before final submit.`,
    );
  } else if (focus) {
    parts.push(
      `${prefix} Next checklist step [${focus.status}] "${focus.title}" per the user mission.`,
    );
  } else if (input.todos.length > 0 && open.length === 0) {
    parts.push(`${prefix} Checklist closed — call submit once.`);
  }

  return parts;
}

/** When every todo is closed, one-line submit nudge (injectable submit tool name). */
export function buildSubmitWhenChecklistClosedSteering(
  todos: OwmTodoHintLine[],
  opts?: { submitToolName?: string; hostPrefix?: string },
): string {
  if (todos.length === 0) return "";
  if (openTodos(todos).length > 0) return "";
  const prefix = (opts?.hostPrefix ?? "[Host]").trim() || "[Host]";
  const submit = opts?.submitToolName?.trim() || "submit";
  return (
    `${prefix} Checklist fully closed — call ${submit} success now with a concise summary. ` +
    `Do not repeat domain tools unless ${submit} reports memory checkpoints short.`
  );
}

export type BuildChecklistPrimacyLeadInput = {
  todos: OwmTodoHintLine[];
  /** When set, escalate to required-next close-out for that family. */
  lag?: ChecklistLagMatch;
  todoToolName?: string;
  hostPrefix?: string;
};

/**
 * First-class Host lead for checklist discipline. Hosts must place this at the
 * top of the projected user message (see `checklistLead` on projectMessagesForOwm).
 */
export function buildChecklistPrimacyLead(
  input: BuildChecklistPrimacyLeadInput,
): string {
  if (!input.todos.length) return "";
  const prefix = (input.hostPrefix ?? "[Host]").trim() || "[Host]";
  const todoTool = input.todoToolName?.trim() || "todo tool";
  const open = openTodos(input.todos);
  const lag = input.lag;

  if (lag) {
    const refs = formatChecklistLagTodoRefs(lag.openMatching);
    return (
      `${prefix} CRITICAL — checklist lags tool evidence (${lag.family.id}). ` +
      `Required next action: call ${todoTool} with merge:true and mark these ids completed: ${refs}. ` +
      `Do not spawn, shop, remember, or submit until those items are closed.`
    );
  }

  if (open.length === 0) {
    return (
      `${prefix} Checklist primacy: every item is closed — call submit when memory gates allow. ` +
      `Reuse existing ids only; never invent a parallel list.`
    );
  }

  return (
    `${prefix} Checklist primacy: Neural todos are authoritative. ` +
    `As soon as digests prove a step’s done-when, call ${todoTool} merge:true on those existing ids before any advancing tool. ` +
    `Never invent new ids or a second checklist.`
  );
}
