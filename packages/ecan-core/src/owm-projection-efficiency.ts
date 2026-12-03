import { OWM_EPISODIC_FULL_ASSISTANT_MAX_CHARS } from "./ecan-episodic-turn.js";

/** Lines models often add that add tokens without replay value in full-history baseline. */
const EPISODIC_BOILERPLATE_LINES: RegExp[] = [
  /^-?\s*no mistakes identified\.?$/i,
  /^-?\s*no mistakes identified;.*$/i,
  /^-?\s*open questions:\s*none\.?$/i,
  /^-?\s*no open questions.*$/i,
  /^-?\s*none at this time\.?$/i,
];

function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/** Strip low-signal episodic boilerplate before projection or storage. */
export function tightenEpisodicVerbiage(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (EPISODIC_BOILERPLATE_LINES.some((re) => re.test(trimmed))) continue;
    kept.push(line.trimEnd());
  }
  return kept.join("\n").trim();
}

/**
 * Body stored/projected for a turn: episodic (tightened) unless public reply is
 * shorter — NCP-E must not project more than naive client history would replay
 * for that assistant turn (public text only).
 */
export function chooseOwmMemoryBody(
  episodic: string | undefined,
  assistantPublic: string | undefined,
): string | undefined {
  const ep = episodic ? tightenEpisodicVerbiage(episodic) : "";
  const pub = assistantPublic?.trim()
    ? clip(assistantPublic.trim(), OWM_EPISODIC_FULL_ASSISTANT_MAX_CHARS)
    : "";
  if (!ep && !pub) return undefined;
  if (!ep) return pub;
  if (!pub) return ep;
  return ep.length <= pub.length ? ep : pub;
}

/** Chars a full-history replay would add for this turn (user + public assistant). */
export function naiveReplayCharsForTurn(
  lastUserMessage: string,
  assistantPublic: string | undefined,
): number {
  const user = lastUserMessage.trim().length;
  const asst = assistantPublic?.trim().length ?? 0;
  return user + asst;
}

/** Prefix used on each projected turn line (for comparing line size to replay). */
export function projectionTurnLinePrefix(turnIndex: number): string {
  return `• Turn ${turnIndex} summary:\n`;
}