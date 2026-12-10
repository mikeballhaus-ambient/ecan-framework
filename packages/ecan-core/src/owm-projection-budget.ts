import type { OwmCheckpoint } from "./ecan.js";
import {
  naiveReplayCharsForTurn,
  projectionTurnLinePrefix,
} from "./owm-projection-efficiency.js";

/** Suffix on the synthetic user message before live chat user text (`agentInteractionType: chat`). */
export const OWM_CURRENT_USER_DIVIDER =
  "\n\n---\nCurrent user message:\n";

/**
 * Suffix before a fixed pack/automated task brief (`agentInteractionType: automated`).
 * Avoids framing a static brief as a new user utterance each turn.
 */
export const OWM_TASK_BRIEF_DIVIDER =
  "\n\n---\nTask brief (fixed reference for this agent scope — not a new request; items may already be [done] — trust Session todos / Session status, do not restart closed steps):\n";

/**
 * Closing line after Session status echo (automated projection only).
 * Intended as the final prose before the model chooses the next tool.
 */
export const OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE =
  "**You now have the latest status on the brief above. Choose the next tool from the open Session status items — do not restart [done] steps.**";

/** Sum of user + assistant content in client history before the latest user turn. */
export function naivePriorTranscriptChars(
  convo: { role: string; content: string }[],
  lastUser: string,
): number {
  let total = 0;
  let seenLastUser = false;
  for (let i = convo.length - 1; i >= 0; i--) {
    const m = convo[i]!;
    if (!seenLastUser && m.role === "user" && m.content === lastUser) {
      seenLastUser = true;
      continue;
    }
    if (m.role === "user" || m.role === "assistant") {
      total += m.content.length;
    }
  }
  return total;
}

/**
 * Max chars for OWM section so `section + divider + lastUser` ≤ full client replay.
 * Pass `dividerLen` when using a non-default divider (e.g. automated task brief).
 */
export function maxOwmSectionCharsForInvariant(
  priorTranscriptChars: number,
  dividerLen: number = OWM_CURRENT_USER_DIVIDER.length,
): number {
  return Math.max(0, priorTranscriptChars - dividerLen);
}

/** Per-checkpoint body cap from naive replay of that turn (NCP-E). */
export function maxMemoryBodyCharsForCheckpoint(cp: OwmCheckpoint): number {
  const prefix = projectionTurnLinePrefix(cp.turnIndex);
  const replay = naiveReplayCharsForTurn(
    cp.lastUserMessage,
    cp.assistantPublicText,
  );
  return Math.max(48, replay - prefix.length);
}

function extractNeuralSection(block: string): {
  before: string;
  neural: string;
  after: string;
} {
  const idx = block.indexOf("[Neural memory");
  if (idx < 0) return { before: block, neural: "", after: "" };
  const rest = block.slice(idx);
  const nextTurn = rest.search(/\n• Turn \d+|\n\[Earlier/);
  if (nextTurn > 0) {
    return {
      before: block.slice(0, idx).trimEnd(),
      neural: rest.slice(0, nextTurn).trim(),
      after: rest.slice(nextTurn).trimStart(),
    };
  }
  return {
    before: block.slice(0, idx).trimEnd(),
    neural: rest.trim(),
    after: "",
  };
}

/**
 * Shrink projection text until ≤ maxChars.
 * **Neural memory digests are never dropped** — shrink rollup / turn lines only.
 * If digests alone exceed maxChars, the section grows to fit them.
 */
export function shrinkOwmProjectionBlock(
  block: string,
  maxChars: number,
): string {
  const trimmed = block.trim();
  if (!trimmed) return "";
  if (maxChars <= 0) return "";
  if (trimmed.length <= maxChars) return trimmed;

  const { before, neural, after } = extractNeuralSection(trimmed);
  const neuralBudget = neural ? neural.length + (before || after ? 2 : 0) : 0;
  const otherBudget = Math.max(0, maxChars - neuralBudget);

  let other = [before, after].filter(Boolean).join("\n\n").trim();

  const dropRollup = () => {
    other = other
      .replace(
        /\n• Turns \d+–\d+ \(rolled up\):[\s\S]*?(?=\n• Turn \d+|$)/,
        "",
      )
      .trim();
  };

  const keepRecentTurnLines = (count: number) => {
    const earlierIdx = other.indexOf("[Earlier turns");
    const preamble =
      earlierIdx >= 0 ? other.slice(0, earlierIdx).trimEnd() : "";
    const fromEarlier = earlierIdx >= 0 ? other.slice(earlierIdx) : other;
    const headerMatch = fromEarlier.match(/^\[Earlier turns[^\n]*\]\n*/);
    const earlierHeader = headerMatch?.[0] ?? "";
    const body = fromEarlier.slice(earlierHeader.length);
    const turnLines = body.split(/\n(?=• Turn \d+)/).filter((l) => l.trim());
    if (turnLines.length === 0) return;
    const kept = turnLines.slice(-count);
    const prefix = [preamble, earlierHeader.trimEnd()].filter(Boolean).join("\n\n");
    other = (prefix ? `${prefix}\n` : "") + kept.join("\n");
    other = other.trim();
  };

  if (other.length > otherBudget) {
    dropRollup();
  }
  if (other.length > otherBudget) {
    for (const keep of [3, 2, 1]) {
      keepRecentTurnLines(keep);
      if (other.length <= otherBudget) break;
    }
  }
  // Compact-not-truncate: never head-ellipsis non-Neural remainder; prefer dropping
  // older turn lines via keepRecentTurnLines above. If still over budget, keep Neural
  // intact and omit remaining other (no mid-string chop of evidence).
  if (other.length > otherBudget) {
    other = "";
  }

  const parts = [neural, other].filter(Boolean);
  return parts.join("\n\n").trim();
}
