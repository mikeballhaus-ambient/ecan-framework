import { z } from "zod";
import {
  OWM_CURRENT_USER_DIVIDER,
  OWM_TASK_BRIEF_DIVIDER,
} from "./owm-projection-budget.js";

/**
 * How the host interaction is framed in OWM projection.
 * - `chat` — each trailing user text is a live user utterance (default).
 * - `automated` — trailing text is a fixed task brief for the agent scope (pack / unattended runners).
 */
export const AgentInteractionTypeSchema = z.enum(["chat", "automated"]);
export type AgentInteractionType = z.infer<typeof AgentInteractionTypeSchema>;

export const DEFAULT_AGENT_INTERACTION_TYPE: AgentInteractionType = "chat";

/** Resolve the synthetic-user tail divider for {@link projectMessagesForOwm}. */
export function owmUserTailDividerForInteraction(
  type: AgentInteractionType = DEFAULT_AGENT_INTERACTION_TYPE,
): string {
  return type === "automated"
    ? OWM_TASK_BRIEF_DIVIDER
    : OWM_CURRENT_USER_DIVIDER;
}
