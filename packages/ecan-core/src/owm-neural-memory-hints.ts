/** Soft advisory only — digests/todos are never dropped or head-clipped to fit. */
export const OWM_NEURAL_MEMORY_HINTS_MAX_CHARS = 48_000;

/**
 * @deprecated No longer applied — digestSummary is pass-through. Kept for export stability.
 */
export const OWM_NEURAL_DIGEST_SUMMARY_LINE_MAX = Number.MAX_SAFE_INTEGER;

/** Compact todo line for projection (no JSON detail). */
export type OwmTodoHintLine = {
  id: string;
  status: string;
  title: string;
};

/** Offloaded tool result stored in OWM ledger (pointer recall). */
export type OwmLedgerToolPointerHint = {
  ledgerEventId: string;
  turnIndex: number;
  toolName: string;
  ok: boolean;
  /** Host-only — never replay JSON previews into OWM projection. */
  byteLen?: number;
  /** One-line digest so OWM projection stays actionable without a recall hop. */
  digestSummary?: string;
  /**
   * Agent that produced this tool result. Hosts should filter Neural digests by
   * current agentId so child scrap walls are not merged into the parent.
   */
  agentId?: string;
};

export type BuildNeuralMemoryHintsInput = {
  todos?: OwmTodoHintLine[];
  /** All run digests for this session — hosts should pass the full set (never a sliding window). */
  ledgerPointers?: OwmLedgerToolPointerHint[];
  maxChars?: number;
  /** Host todo tool name shown in hint copy (default memory_todo_*). */
  todoToolName?: string;
  /** Host ledger recall tool (default memory_ledger_get). */
  recallToolName?: string;
  /** When set, prepends checklist discipline copy above the session todo list. */
  submitToolName?: string;
  /** Prefix for discipline lines (default `[Host]`). */
  hostPrefix?: string;
  /**
   * When false, skips discipline even if `submitToolName` is set.
   * Default: emit discipline when `submitToolName` is set.
   */
  checklistDiscipline?: boolean;
  /**
   * Label before the count summary in `buildNeuralSessionTodosSection`
   * (default `"Session todos"`). Use e.g. `"Session status (authoritative; …)"`
   * for the post–tool-turn echo under automated projection.
   */
  titlePrefix?: string;
};

export function shouldEmitNeuralChecklistDisciplineLine(
  input: BuildNeuralMemoryHintsInput | undefined,
): boolean {
  if (!input || input.checklistDiscipline === false) return false;
  if ((input.todos?.length ?? 0) <= 0) return false;
  return Boolean(input.submitToolName?.trim());
}

function neuralTodoOpenCount(todos: OwmTodoHintLine[] | undefined): number {
  if (!todos?.length) return 0;
  let open = 0;
  for (const t of todos) {
    if (t.status !== "done" && t.status !== "cancelled") open += 1;
  }
  return open;
}

/** Checklist discipline block above the session todo list (no digest/title lag inference). */
export function buildNeuralChecklistDisciplineLine(
  input: Pick<
    BuildNeuralMemoryHintsInput,
    "todoToolName" | "submitToolName" | "todos"
  >,
): string {
  const submit = input.submitToolName?.trim();
  if (!submit) return "";
  const todoTool = input.todoToolName?.trim() || "memory_todo_*";
  const open = neuralTodoOpenCount(input.todos);
  if ((input.todos?.length ?? 0) > 0 && open === 0) {
    return [
      `**CRITICAL: session todos**`,
      `- Checklist is fully closed (0 open). Call ${submit} now with a concise summary.`,
      `- Do not re-run domain tools or re-read the task brief below just because it is still shown — it is not a new assignment.`,
      `- Only use ${todoTool} if ${submit} reports open todos or memory checkpoints short.`,
    ].join("\n");
  }
  return [
    `**CRITICAL: session todos**`,
    `- You MUST keep session todos current.`,
    `- Use ${todoTool} merge:true on the id= rows below as each step completes.`,
    `- ${submit} is rejected until every item is closed.`,
    `- You must stop now and review that the current in_progress item(s) below are actually the task you are actively working on.`,
    `  - If not, you must first complete that todo and set the next todo to in_progress.`,
  ].join("\n");
}

/** Session todo checklist only (no Neural header or ledger digests). */
export function buildNeuralSessionTodosSection(
  input: BuildNeuralMemoryHintsInput,
): string {
  const todos = input.todos ?? [];
  if (todos.length === 0) return "";
  let openCount = 0;
  let closedCount = 0;
  let inProgressCount = 0;
  let pendingCount = 0;
  for (const t of todos) {
    if (t.status === "done" || t.status === "cancelled") {
      closedCount += 1;
      continue;
    }
    openCount += 1;
    if (t.status === "in_progress") inProgressCount += 1;
    else if (t.status === "pending") pendingCount += 1;
  }
  const openSummary =
    openCount > 0
      ? `${openCount} open (${inProgressCount} in_progress, ${pendingCount} pending)`
      : "0 open";
  const title = input.titlePrefix?.trim() || "Session todos";
  const lines: string[] = [
    `• ${title} (${todos.length} total, ${openSummary}, ${closedCount} closed):`,
  ];
  // Preserve host checklist order — projection is the only ordering signal.
  for (const t of todos) {
    lines.push(`  - [${t.status}] ${t.title.trim()} (id=${t.id})`);
  }
  return lines.join("\n");
}

/** Neural memory header plus offloaded tool digests (no session todo list). */
export function buildNeuralMemoryHeaderAndLedgersSection(
  input: BuildNeuralMemoryHintsInput,
): string {
  const todoTool = input.todoToolName?.trim() || "memory_todo_*";
  const recallTool = input.recallToolName?.trim() || "memory_ledger_get";
  const lines: string[] = [
    `[Neural memory — authoritative host state; use ${todoTool} / ${recallTool} to expand]`,
  ];

  const ptrs = input.ledgerPointers ?? [];
  if (ptrs.length > 0) {
    lines.push("");
    lines.push(
      `• Offloaded tool results (${ptrs.length}) — digests retained for this run; full text in ledger; recall ${recallTool}:`,
    );
    for (const p of ptrs) {
      const size =
        typeof p.byteLen === "number" && p.byteLen > 0
          ? ` (${p.byteLen}B offloaded)`
          : "";
      const raw =
        typeof p.digestSummary === "string" ? p.digestSummary.trimEnd() : "";
      const head = `  - T${p.turnIndex} ${p.toolName}${p.ok ? "" : " (failed)"}${size}`;
      if (!raw.trim()) {
        lines.push(`${head} owmLedgerId=${p.ledgerEventId}`);
        continue;
      }
      if (raw.includes("\n")) {
        lines.push(`${head} — ${raw.trimEnd()}`);
        lines.push(`    owmLedgerId=${p.ledgerEventId}`);
      } else {
        lines.push(`${head} — ${raw.trim()} owmLedgerId=${p.ledgerEventId}`);
      }
    }
  }

  if (lines.length === 1 && ptrs.length === 0) {
    return lines[0]!;
  }
  return lines.join("\n");
}

/** True when projection should include a neural-memory hints block (todos and/or ledger pointers). */
export function neuralMemoryHintsHaveContent(
  input: BuildNeuralMemoryHintsInput | undefined,
): boolean {
  if (!input) return false;
  return (input.todos?.length ?? 0) > 0 || (input.ledgerPointers?.length ?? 0) > 0;
}

/**
 * Compact session state the model can use without re-prefilling tool JSON.
 * Full bodies: host recall tool with `owmLedgerId`.
 *
 * **Digest lifetime:** every `ledgerPointers` entry is rendered. Do not pass a
 * truncated window — digests must survive OWM compression for the whole run.
 * Todo titles and digestSummary are never head-clipped.
 */
export function buildNeuralMemoryHintsSection(
  input: BuildNeuralMemoryHintsInput,
): string {
  const discipline = shouldEmitNeuralChecklistDisciplineLine(input)
    ? buildNeuralChecklistDisciplineLine(input)
    : "";
  const todosBlock = buildNeuralSessionTodosSection(input);
  const neuralBlock = buildNeuralMemoryHeaderAndLedgersSection(input);
  const parts = [discipline, todosBlock, neuralBlock].filter(Boolean);
  if (parts.length === 0) return "";

  // Digests/todos are never char-truncated. maxChars is ignored for fidelity.
  void input.maxChars;
  void OWM_NEURAL_MEMORY_HINTS_MAX_CHARS;
  return parts.join("\n\n");
}
