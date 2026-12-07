import type { OwmCheckpoint, OwmProvenance } from "./ecan.js";
import {
  coerceAssurancePolicy,
  type AssurancePolicy,
} from "./assurance-policy.js";
import { chooseOwmMemoryBody } from "./owm-projection-efficiency.js";
import { shrinkOwmProjectionBlock } from "./owm-projection-budget.js";
import {
  buildNeuralMemoryHintsSection,
  neuralMemoryHintsHaveContent,
  type BuildNeuralMemoryHintsInput,
} from "./owm-neural-memory-hints.js";
import { reconcileMemoryBodyWithToolNames } from "./owm-episodic-ground-truth.js";

export const OWM_PROJECTION_BLOCK_MAX_CHARS = 6000;
export const OWM_PROJECTION_RECENT_TURNS = 18;
export const OWM_PROJECTION_ROLLUP_MIN_TURNS = 6;
/** Per-turn memory body cap (absolute) — OWM stays O(1) vs full transcript replay. */
export const OWM_PROJECTION_TURN_BODY_MAX_CHARS = 520;

export type EpisodicProjectionMode = "trusted" | "tentative" | "withheld";

const TENTATIVE_PREFIX =
  "[Tentative — verify against this turn's tools and retrieval]\n";

export function episodicProjectionMode(
  policyOrProfile: AssurancePolicy | string,
  provenance: OwmProvenance | undefined,
  episodicInBand: boolean | undefined,
): EpisodicProjectionMode {
  const policy = coerceAssurancePolicy(policyOrProfile);
  if (!provenance || provenance === "user" || provenance === "tool") {
    return "trusted";
  }
  if (provenance === "orchestrator") return "trusted";
  if (episodicInBand) return "trusted";
  return policy.episodicDefaultForModelHypothesis;
}

export function formatEpisodicForProjection(
  policyOrProfile: AssurancePolicy | string,
  turnIndex: number,
  episodicSnapshot: string,
  provenance: OwmProvenance | undefined,
  episodicInBand: boolean | undefined,
): string | null {
  const mode = episodicProjectionMode(policyOrProfile, provenance, episodicInBand);
  if (mode === "withheld") return null;
  const body = episodicSnapshot.trim();
  if (!body) return null;
  const prefix =
    mode === "tentative" ? TENTATIVE_PREFIX : "";
  return `• Turn ${turnIndex} summary:\n${prefix}${body}`;
}

export function rollupCheckpointSummaries(
  checkpoints: OwmCheckpoint[],
): string {
  const parts: string[] = [];
  for (const cp of checkpoints) {
    const rawBody = chooseOwmMemoryBody(
      cp.episodicSnapshot,
      cp.assistantPublicText,
    );
    const body = rawBody
      ? reconcileMemoryBodyWithToolNames(rawBody, cp.toolNamesUsed)
      : rawBody;
    if (body) {
      parts.push(`T${cp.turnIndex}: ${body.slice(0, 220)}`);
    } else {
      parts.push(
        `T${cp.turnIndex}: user="${cp.lastUserMessage.slice(0, 80)}"`,
      );
    }
  }
  const joined = parts.join(" | ");
  return joined.length > 2400 ? `${joined.slice(0, 2399)}…` : joined;
}

export type OwmProjectionBuildOptions = {
  /** Policy document or legacy profile id string. */
  assuranceProfile: AssurancePolicy | string;
  maxChars?: number;
  recentTurns?: number;
  rollupMinTurns?: number;
  /** Live session todos + ledger pointers (host-built). */
  neuralMemoryHints?: BuildNeuralMemoryHintsInput;
  /**
   * @deprecated No longer hard-caps the OWM section (absolute `maxChars` / rollup only).
   * Kept optional for callers / metrics; ignored for size limits.
   */
  priorTranscriptCharBudget?: number;
};

export type OwmProjectionRollupSlice = {
  fromTurnIndex: number;
  toTurnIndex: number;
  summaryText: string;
};

export type OwmProjectionBuildResult = {
  block: string;
  rollup?: OwmProjectionRollupSlice;
};

function maxOwmSectionFromOptions(options: OwmProjectionBuildOptions): number {
  return options.maxChars ?? OWM_PROJECTION_BLOCK_MAX_CHARS;
}

/** Build model-facing OWM history block (plain language). */
export function buildOwmProjectionBlock(
  checkpoints: OwmCheckpoint[],
  options: OwmProjectionBuildOptions,
): OwmProjectionBuildResult {
  const maxChars = options.maxChars ?? OWM_PROJECTION_BLOCK_MAX_CHARS;
  const recentTurns = options.recentTurns ?? OWM_PROJECTION_RECENT_TURNS;
  const rollupMin = options.rollupMinTurns ?? OWM_PROJECTION_ROLLUP_MIN_TURNS;

  const hintsSection = neuralMemoryHintsHaveContent(options.neuralMemoryHints)
    ? buildNeuralMemoryHintsSection(options.neuralMemoryHints!)
    : "";

  if (checkpoints.length === 0) {
    const only = shrinkOwmProjectionBlock(
      hintsSection,
      maxOwmSectionFromOptions(options),
    );
    return { block: only };
  }

  const lines: string[] = [
    `[Earlier turns — use only the facts below; do not invent beyond this section.]`,
  ];
  if (hintsSection) {
    lines.push(hintsSection);
  }

  const projectable = checkpoints.filter((cp) => {
    const body = chooseOwmMemoryBody(cp.episodicSnapshot, cp.assistantPublicText);
    if (!body) return true;
    const prov = cp.provenanceByField?.episodicSnapshot ?? cp.provenance;
    return (
      formatEpisodicForProjection(
        options.assuranceProfile,
        cp.turnIndex,
        body,
        prov,
        cp.episodicInBand,
      ) != null
    );
  });

  let head: OwmCheckpoint[] = projectable;
  let tail: OwmCheckpoint[] = [];
  let rollup: OwmProjectionRollupSlice | undefined;
  if (projectable.length > recentTurns + rollupMin) {
    const split = projectable.length - recentTurns;
    head = projectable.slice(0, split);
    tail = projectable.slice(split);
    const from = head[0]!.turnIndex;
    const to = head[head.length - 1]!.turnIndex;
    const summaryText = rollupCheckpointSummaries(head);
    rollup = { fromTurnIndex: from, toTurnIndex: to, summaryText };
    lines.push(`• Turns ${from}–${to} (rolled up):\n${summaryText}`);
  } else {
    tail = projectable;
  }

  for (const cp of tail) {
    let memoryBody = chooseOwmMemoryBody(
      cp.episodicSnapshot,
      cp.assistantPublicText,
    );
    if (memoryBody) {
      memoryBody = reconcileMemoryBodyWithToolNames(
        memoryBody,
        cp.toolNamesUsed,
      );
    }
    const perTurnCap = OWM_PROJECTION_TURN_BODY_MAX_CHARS;
    if (memoryBody && memoryBody.length > perTurnCap) {
      memoryBody = `${memoryBody.slice(0, Math.max(1, perTurnCap - 1))}…`;
    }
    if (memoryBody) {
      const prov = cp.provenanceByField?.episodicSnapshot ?? cp.provenance;
      const line = formatEpisodicForProjection(
        options.assuranceProfile,
        cp.turnIndex,
        memoryBody,
        prov,
        cp.episodicInBand,
      );
      if (line) {
        lines.push(line);
      } else {
        lines.push(
          `• Turn ${cp.turnIndex}: user="${cp.lastUserMessage.slice(0, 200)}"` +
            (cp.toolNamesUsed.length
              ? ` tools=[${cp.toolNamesUsed.join(", ")}]`
              : ""),
        );
      }
    } else {
      lines.push(
        `• Turn ${cp.turnIndex}: user="${cp.lastUserMessage.slice(0, 200)}"` +
          (cp.toolNamesUsed.length
            ? ` tools=[${cp.toolNamesUsed.join(", ")}]`
            : "") +
          (cp.competenceProgram
            ? ` intent=${cp.competenceProgram.intent}`
            : ""),
      );
    }
  }

  let block = lines.join("\n");
  block = shrinkOwmProjectionBlock(block, maxOwmSectionFromOptions(options));
  return { block, rollup };
}