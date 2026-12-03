import type { OwmCheckpoint } from "./ecan.js";
import {
  naiveReplayCharsForTurn,
  projectionTurnLinePrefix,
} from "./owm-projection-efficiency.js";

/** Suffix on the synthetic user message before the live user text. */
export const OWM_CURRENT_USER_DIVIDER =
  "\n\n---\nCurrent user message:\n";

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

/** Max chars for OWM section so `section + divider + lastUser` ≤ full client replay. */
export function maxOwmSectionCharsForInvariant(
  priorTranscriptChars: number,
): number {
  return Math.max(0, priorTranscriptChars - OWM_CURRENT_USER_DIVIDER.length);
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

/**
 * Shrink projection text until ≤ maxChars, preferring to drop hints/rollup before turn facts.
 */
export function shrinkOwmProjectionBlock(
  block: string,
  maxChars: number,
): string {
  const trimmed = block.trim();
  if (!trimmed) return "";
  if (maxChars <= 0) return "";
  if (trimmed.length <= maxChars) return trimmed;

  let working = trimmed;

  const dropNeuralHints = () => {
    const idx = working.indexOf("[Neural memory");
    if (idx < 0) return;
    const rest = working.slice(idx);
    const nextTurn = rest.search(/\n• Turn \d+|\n\[Earlier/);
    if (nextTurn > 0) {
      working = (working.slice(0, idx) + rest.slice(nextTurn)).trim();
    } else {
      working = working.slice(0, idx).trim();
    }
  };

  const dropRollup = () => {
    working = working.replace(
      /\n• Turns \d+–\d+ \(rolled up\):[\s\S]*?(?=\n• Turn \d+|$)/,
      "",
    ).trim();
  };

  const keepRecentTurnLines = (count: number) => {
    const headerMatch = working.match(
      /^\[Earlier turns[\s\S]*?\]\n*/,
    );
    const header = headerMatch?.[0] ?? "";
    const body = working.slice(header.length);
    const turnLines = body.split(/\n(?=• Turn \d+)/).filter((l) => l.trim());
    const kept = turnLines.slice(-count);
    working = (header + kept.join("\n")).trim();
  };

  dropNeuralHints();
  if (working.length <= maxChars) return working;

  dropRollup();
  if (working.length <= maxChars) return working;

  for (const keep of [3, 2, 1]) {
    keepRecentTurnLines(keep);
    if (working.length <= maxChars) return working;
  }

  if (working.length > maxChars) {
    return `${working.slice(0, Math.max(1, maxChars - 1))}…`;
  }
  return working;
}