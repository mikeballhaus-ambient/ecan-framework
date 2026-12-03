import type { EcanAssuranceProfile } from "@ecan-framework/core";
import { listOwmTodos, mutateOwmTodos } from "./owm-todo-store.js";
import { peekNextOwmTurnIndex } from "./owm-store.js";

const REMIND_RE =
  /\b(?:remind\s+me\s+to|todo:)\s+(.+?)(?:\.|$)/i;

/** User is directing MCP todo tools — do not also seed from regex. */
const MCP_TODO_INSTRUCTION_RE =
  /\b(?:todo_add|todo_remove|todo_list|todo_set_status|session\s+todo\s+tools?|use\s+the\s+todo\s+tools)\b/i;

/** Strip wrapping quotes / fancy quotes the walkthrough often includes. */
export function normalizeOrchestratorTodoTitle(raw: string): string {
  let t = raw.trim().slice(0, 500);
  t = t.replace(/^[\s"'“‘«]+/, "").replace(/[\s"'”’»]+$/, "").trim();
  return t;
}

function titlesMatch(a: string, b: string): boolean {
  return (
    normalizeOrchestratorTodoTitle(a).toLowerCase() ===
    normalizeOrchestratorTodoTitle(b).toLowerCase()
  );
}

/** Seed todos from simple orchestrator rules before OWM commit (no LLM). */
export function orchestratorTodosFromUserMessage(input: {
  sessionId: string;
  lastUser: string;
  assuranceProfile: EcanAssuranceProfile;
}): string[] {
  if (MCP_TODO_INSTRUCTION_RE.test(input.lastUser)) return [];
  const match = input.lastUser.match(REMIND_RE);
  if (!match?.[1]?.trim()) return [];
  const title = normalizeOrchestratorTodoTitle(match[1]);
  if (!title) return [];

  const open = listOwmTodos(input.sessionId).filter(
    (t) => t.status === "pending" || t.status === "in_progress",
  );
  if (open.some((t) => titlesMatch(t.title, title))) {
    return [];
  }

  const turnIndex = Math.max(0, peekNextOwmTurnIndex(input.sessionId) - 1);
  const result = mutateOwmTodos({
    sessionId: input.sessionId,
    body: { add: [{ title }], provenance: "orchestrator" },
    assuranceProfile: input.assuranceProfile,
    turnIndex,
  });
  if (!result.ok) return [];
  return result.addedIds;
}
