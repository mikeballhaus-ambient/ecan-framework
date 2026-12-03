/** Delimiters the model appends after the user-visible answer (parsed by host; stripped from UI). */
export const TURN_MEMORY_BLOCK_BEGIN = "\n---TURN_MEMORY_START---\n";
export const TURN_MEMORY_BLOCK_END = "\n---TURN_MEMORY_END---\n";

/** Legacy markers (still accepted when parsing older replies). */
const LEGACY_EPISODIC_BEGIN = "\n---ECAN_EPISODIC---\n";
const LEGACY_EPISODIC_END = "\n---END_ECAN_EPISODIC---\n";

/** Models often omit the padded newlines from the prompt template. */
const BARE_TURN_MEMORY_START = "---TURN_MEMORY_START---";
const BARE_TURN_MEMORY_END = "---TURN_MEMORY_END---";
const BARE_LEGACY_EPISODIC_START = "---ECAN_EPISODIC---";
const BARE_LEGACY_EPISODIC_END = "---END_ECAN_EPISODIC---";

/** @deprecated Use TURN_MEMORY_BLOCK_BEGIN — same value. */
export const ECAN_EPISODIC_BEGIN = TURN_MEMORY_BLOCK_BEGIN;
/** @deprecated Use TURN_MEMORY_BLOCK_END — same value. */
export const ECAN_EPISODIC_END = TURN_MEMORY_BLOCK_END;

/** In-band turn-memory bullets (inside markers). */
export const ECAN_EPISODIC_SNAPSHOT_MAX_CHARS = 1200;
/** When no in-band block, store full public assistant reply on checkpoint. */
export const OWM_EPISODIC_FULL_ASSISTANT_MAX_CHARS = 6000;

function beginMarkers(): string[] {
  return [
    TURN_MEMORY_BLOCK_BEGIN,
    LEGACY_EPISODIC_BEGIN,
    BARE_TURN_MEMORY_START,
    BARE_LEGACY_EPISODIC_START,
  ];
}

function endMarkersFor(begin: string): string[] {
  if (begin === LEGACY_EPISODIC_BEGIN || begin === BARE_LEGACY_EPISODIC_START) {
    return [LEGACY_EPISODIC_END, BARE_LEGACY_EPISODIC_END];
  }
  return [TURN_MEMORY_BLOCK_END, BARE_TURN_MEMORY_END];
}

function findBeginIndex(full: string): { index: number; marker: string } | null {
  let best: { index: number; marker: string } | null = null;
  for (const marker of beginMarkers()) {
    const index = full.indexOf(marker);
    if (index < 0) continue;
    if (!best || index < best.index) best = { index, marker };
  }
  return best;
}

function findEndIndex(full: string, afterBegin: number, beginMarker: string): number {
  for (const end of endMarkersFor(beginMarker)) {
    const idx = full.indexOf(end, afterBegin);
    if (idx >= 0) return idx;
  }
  return -1;
}

function normalizeEpisodicInput(full: string): string {
  return full.replace(/\r\n/g, "\n");
}

export function formatEcanEpisodicTurnInstruction(): string {
  const start = TURN_MEMORY_BLOCK_BEGIN.trim();
  const end = TURN_MEMORY_BLOCK_END.trim();
  return (
    "--- Turn memory (required on every reply) ---\n" +
    "This chat may not include the full conversation history on your next turn. " +
    "After your normal answer to the user, add a short bullet summary wrapped in the marker lines below so the app can remember this turn later.\n\n" +
    "Order:\n" +
    "1) Your complete reply to the user first.\n" +
    "2) Then the memory block using these exact lines (copy them verbatim):\n\n" +
    `${start}\n` +
    "- 3–5 short bullets: user goal, actions taken, tools used (if any), unresolved questions only if real\n" +
    `${end}\n\n` +
    "Rules: only facts from this turn; the app hides the memory block from the user but you must still include it; " +
    `keep bullets under 400 characters inside the markers; do not write filler like \"no mistakes\" or \"open questions: none\".`
  );
}

function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/** Prefix safe to show while streaming (hold back partial begin marker). */
export function publicAssistantPrefixWhileStreaming(full: string): string {
  const normalized = normalizeEpisodicInput(full);
  const found = findBeginIndex(normalized);
  if (found) return normalized.slice(0, found.index).replace(/\s+$/, "");

  const markers = beginMarkers();
  let hold = 0;
  for (const marker of markers) {
    for (let len = 1; len < marker.length && len <= normalized.length; len++) {
      const suffix = normalized.slice(-len);
      if (marker.startsWith(suffix)) {
        hold = Math.max(hold, len);
      }
    }
  }
  for (const bare of [BARE_TURN_MEMORY_START, BARE_LEGACY_EPISODIC_START]) {
    for (let len = 1; len < bare.length && len <= normalized.length; len++) {
      const suffix = normalized.slice(-len);
      if (bare.startsWith(suffix)) hold = Math.max(hold, len);
    }
  }
  return hold > 0 ? normalized.slice(0, normalized.length - hold) : normalized;
}

export type SplitEpisodicResult = {
  publicText: string;
  episodicSnapshot?: string;
  foundInBand: boolean;
};

export function splitAssistantEpisodicSnapshot(full: string): SplitEpisodicResult {
  const normalized = normalizeEpisodicInput(full);
  const found = findBeginIndex(normalized);
  if (!found) {
    return { publicText: normalized.trim(), foundInBand: false };
  }
  const { index: begin, marker } = found;
  const afterBegin = begin + marker.length;
  const endIdx = findEndIndex(normalized, afterBegin, marker);
  const rawSnap =
    endIdx >= 0 ? normalized.slice(afterBegin, endIdx) : normalized.slice(afterBegin);
  const episodicSnapshot = clip(rawSnap, ECAN_EPISODIC_SNAPSHOT_MAX_CHARS);
  const publicText = normalized.slice(0, begin).replace(/\s+$/, "");
  return {
    publicText,
    episodicSnapshot: episodicSnapshot || undefined,
    foundInBand: Boolean(episodicSnapshot?.trim()),
  };
}