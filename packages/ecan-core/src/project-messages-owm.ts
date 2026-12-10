import {
  DEFAULT_AGENT_INTERACTION_TYPE,
  owmUserTailDividerForInteraction,
  type AgentInteractionType,
} from "./agent-interaction-type.js";

/** Minimal chat message shape for OWM collapse (host-agnostic). */
export type OwmProjectableMessage = {
  role: string;
  content?: string;
  tool_calls?: unknown[];
  tool_call_id?: string;
  name?: string;
};

export type ProjectMessagesForOwmInput<T extends OwmProjectableMessage> = {
  messages: T[];
  /** Pre-built Neural memory / OWM history block (may be empty). */
  projectionBlock?: string;
  /**
   * First-class checklist primacy lead — always ordered before other Host steering
   * and the Neural projection block when present.
   */
  checklistLead?: string;
  /** Host product steering strings (checklist, next-action, etc.). */
  steeringPrefix?: string;
  steeringParts?: string[];
  /**
   * When true (default), append the trailing assistant tool_calls + tool results
   * so the model still sees the immediate result under OWM collapse.
   */
  preserveLastToolTurn?: boolean;
  /**
   * `chat` (default): trailing text labeled as a live user message.
   * `automated`: trailing text labeled as a fixed task brief for the agent scope.
   */
  agentInteractionType?: AgentInteractionType;
  /**
   * When `agentInteractionType` is `automated`, appended as a **second user**
   * message after the last tool turn (Session status + next-action nudge).
   * Ignored for `chat` even if set.
   */
  afterLastToolTurn?: string;
  /**
   * Final trailing **user** message after `afterLastToolTurn` (when present).
   * Applied for **both** `chat` and `automated` — last text before the next action.
   */
  finalTrailingUser?: string;
};

export type ProjectMessagesForOwmResult<T extends OwmProjectableMessage> = {
  messages: T[];
  lastUser: string;
  hadProjection: boolean;
};

/** Trailing assistant tool_calls + following tool results (one turn). */
export function extractLastToolTurn<T extends OwmProjectableMessage>(
  convo: T[],
): T[] {
  let start = -1;
  for (let i = convo.length - 1; i >= 0; i--) {
    const m = convo[i];
    if (m?.role === "assistant" && (m.tool_calls?.length ?? 0) > 0) {
      start = i;
      break;
    }
  }
  if (start < 0) return [];
  const out: T[] = [];
  for (let i = start; i < convo.length; i++) {
    const m = convo[i]!;
    if (i > start && (m.role === "assistant" || m.role === "user")) break;
    out.push(m);
  }
  if (!out.some((m) => m.role === "tool")) return [];
  return out;
}

/**
 * Collapse transcript to system + synthetic user (steering + OWM block + last user)
 * and optionally the latest assistant+tool turn. Host supplies steering strings + block.
 */
export function projectMessagesForOwm<T extends OwmProjectableMessage>(
  input: ProjectMessagesForOwmInput<T>,
): ProjectMessagesForOwmResult<T> {
  const system = input.messages.filter((m) => m.role === "system") as T[];
  const convo = input.messages.filter((m) => m.role !== "system") as T[];
  let lastUser = "";
  for (let i = convo.length - 1; i >= 0; i--) {
    if (convo[i]?.role === "user" && convo[i]?.content) {
      lastUser = String(convo[i]!.content);
      break;
    }
  }
  if (!lastUser) {
    return {
      messages: input.messages,
      lastUser: "",
      hadProjection: false,
    };
  }

  const steeringParts = [
    ...(input.checklistLead?.trim() ? [input.checklistLead.trim()] : []),
    ...(input.steeringParts ?? []),
    ...(input.steeringPrefix?.trim() ? [input.steeringPrefix.trim()] : []),
    ...(input.projectionBlock?.trim() ? [input.projectionBlock.trim()] : []),
  ].filter(Boolean);

  const interactionType =
    input.agentInteractionType ?? DEFAULT_AGENT_INTERACTION_TYPE;
  const prefix = steeringParts.join("\n\n");
  const divider = owmUserTailDividerForInteraction(interactionType);
  const userContent = prefix ? `${prefix}${divider}${lastUser}` : lastUser;

  const preserve = input.preserveLastToolTurn !== false;
  const lastToolTurn = preserve ? extractLastToolTurn(convo) : [];

  const projected: T[] = [
    ...system,
    { role: "user", content: userContent } as T,
    ...lastToolTurn,
  ];

  const afterLast =
    interactionType === "automated" ? input.afterLastToolTurn?.trim() : "";
  if (afterLast) {
    projected.push({ role: "user", content: afterLast } as T);
  }

  const finalTrailing = input.finalTrailingUser?.trim() ?? "";
  if (finalTrailing) {
    projected.push({ role: "user", content: finalTrailing } as T);
  }

  return {
    messages: projected,
    lastUser,
    hadProjection:
      Boolean(prefix) ||
      lastToolTurn.length > 0 ||
      Boolean(afterLast) ||
      Boolean(finalTrailing),
  };
}
