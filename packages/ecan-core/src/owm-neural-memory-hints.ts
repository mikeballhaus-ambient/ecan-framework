/** Max chars for the combined neural-memory hints section in OWM projection. */
export const OWM_NEURAL_MEMORY_HINTS_MAX_CHARS = 1400;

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
};

export type BuildNeuralMemoryHintsInput = {
  todos?: OwmTodoHintLine[];
  ledgerPointers?: OwmLedgerToolPointerHint[];
  maxChars?: number;
};

/** True when projection should include a neural-memory hints block (todos and/or ledger pointers). */
export function neuralMemoryHintsHaveContent(
  input: BuildNeuralMemoryHintsInput | undefined,
): boolean {
  if (!input) return false;
  return (input.todos?.length ?? 0) > 0 || (input.ledgerPointers?.length ?? 0) > 0;
}

function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/**
 * Compact session state the model can use without re-prefilling tool JSON.
 * Full bodies: `memory_ledger_get` with `owmLedgerId`.
 */
export function buildNeuralMemoryHintsSection(
  input: BuildNeuralMemoryHintsInput,
): string {
  const maxChars = input.maxChars ?? OWM_NEURAL_MEMORY_HINTS_MAX_CHARS;
  const lines: string[] = [
    "[Neural memory — authoritative host state; use memory_todo_* / memory_ledger_get to expand]",
  ];

  const todos = input.todos ?? [];
  if (todos.length > 0) {
    const open = todos.filter((t) => t.status !== "done" && t.status !== "cancelled");
    const done = todos.length - open.length;
    lines.push(`• Session todos (${todos.length} total, ${open.length} open, ${done} closed):`);
    const show = open.length > 0 ? open : todos.slice(-6);
    for (const t of show.slice(0, 12)) {
      lines.push(`  - [${t.status}] ${clip(t.title, 72)} (id=${t.id})`);
    }
    if (open.length > show.length) {
      lines.push(`  - …and ${open.length - show.length} more open (memory_todo_list).`);
    }
  }

  const ptrs = input.ledgerPointers ?? [];
  if (ptrs.length > 0) {
    lines.push(
      `• Offloaded tool results (${ptrs.length}) — full text in ledger; recall memory_ledger_get:`,
    );
    for (const p of ptrs.slice(0, 8)) {
      const size =
        typeof p.byteLen === "number" && p.byteLen > 0
          ? ` (${p.byteLen}B offloaded)`
          : "";
      lines.push(
        `  - T${p.turnIndex} ${p.toolName}${p.ok ? "" : " (failed)"}${size} owmLedgerId=${p.ledgerEventId}`,
      );
    }
    if (ptrs.length > 8) {
      lines.push(`  - …${ptrs.length - 8} older pointer(s) in session ledger.`);
    }
  }

  if (lines.length === 1) return "";

  const joined = lines.join("\n");
  return joined.length > maxChars ? `${joined.slice(0, maxChars)}…` : joined;
}