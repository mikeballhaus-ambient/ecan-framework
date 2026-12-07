import type { NcpBenchArm, PlaneManifest } from "./ecan.js";

/** Session / turn assurance band for chat UI (deterministic; no LLM judge). */
export const ECAN_AUDIT_RISK_BANDS = [
  "companion",
  "low",
  "medium",
  "high",
] as const;
export type EcanAuditRiskBand = (typeof ECAN_AUDIT_RISK_BANDS)[number];

export const ECAN_AUDIT_RISK_LABELS: Record<EcanAuditRiskBand, string> = {
  companion: "Companion",
  low: "Low risk",
  medium: "Medium risk",
  high: "High risk",
};

export const ECAN_AUDIT_RISK_SEVERITY: Record<
  EcanAuditRiskBand,
  "secondary" | "success" | "warn" | "danger"
> = {
  companion: "secondary",
  low: "success",
  medium: "warn",
  high: "danger",
};

export const NCP_BENCH_ARM_SHORT: Record<NcpBenchArm, string> = {
  a: "A",
  b: "B",
  c: "C",
  ecan: "ECAN",
};

const BAND_RANK: Record<EcanAuditRiskBand, number> = {
  companion: 0,
  low: 1,
  medium: 2,
  high: 3,
};

export function maxAuditRiskBand(
  a: EcanAuditRiskBand,
  b: EcanAuditRiskBand,
): EcanAuditRiskBand {
  return BAND_RANK[b] > BAND_RANK[a] ? b : a;
}

/** Heuristic companion baseline when server did not send a counterfactual gap. */
export function computeFallbackCounterfactualTokens(
  priorManifests: PlaneManifest[],
  userMessageCount: number,
): number | null {
  if (userMessageCount <= 1 || priorManifests.length === 0) return null;
  const samples = priorManifests
    .map((m) => m.estimatedPromptTokens ?? m.ncpE?.estimatedPromptTokens)
    .filter((n): n is number => n != null && n > 0);
  if (samples.length === 0) return null;
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  return Math.max(1, Math.round(avg * userMessageCount));
}

export type TurnSavingsOptions = {
  /** When manifest lacks counterfactualPromptTokens or baseline ≤ actual. */
  fallbackCounterfactualTokens?: number | null;
};

export function computeTurnSavingsPercent(
  manifest: Pick<
    PlaneManifest,
    "estimatedPromptTokens" | "counterfactualPromptTokens"
  >,
  options?: TurnSavingsOptions,
): number | null {
  const actual = manifest.estimatedPromptTokens;
  if (actual == null) return null;

  let baseline = manifest.counterfactualPromptTokens;
  if (baseline == null || baseline <= actual) {
    const fallback = options?.fallbackCounterfactualTokens;
    if (fallback != null && fallback > actual) {
      baseline = fallback;
    } else if (baseline == null || baseline <= actual) {
      return null;
    }
  }

  return Math.min(99, Math.round((1 - actual / baseline) * 100));
}

export type TurnAuditRiskOptions = {
  ecanReferenceEnabled?: boolean;
  /** Delegated child tab with locked scopes — bounded but elevated review. */
  delegationScopesLocked?: boolean;
};

export function computeTurnAuditRiskBand(
  manifest: PlaneManifest,
  options?: TurnAuditRiskOptions,
): EcanAuditRiskBand {
  const ecanOn =
    options?.ecanReferenceEnabled ??
    manifest.planesActive.includes("P4");
  const blocked = manifest.p4.toolCallsBlocked ?? 0;
  const profile = manifest.p4.assuranceProfile;
  const zeroSpawn = manifest.p4.zeroSpawn === true;
  const owmBlocked =
    manifest.owmCommit?.committed === false &&
    Boolean(manifest.owmCommit?.blockReason);

  let band: EcanAuditRiskBand;

  if (!ecanOn) {
    band = blocked > 0 ? "medium" : "companion";
  } else if (blocked > 0 || owmBlocked) {
    band = "high";
  } else if (profile === "high-assurance" || profile.startsWith("high-assurance")) {
    // Prefer policy field when hosts set cleanTurnAuditRiskBand via manifest later;
    // stock + fork ids that keep high-assurance claim use medium when clean.
    band = "medium";
  } else if (manifest.p4.spawnPrimitivesBlocked || zeroSpawn) {
    band = "low";
  } else {
    band = "low";
  }

  if (options?.delegationScopesLocked) {
    band = maxAuditRiskBand(band, "medium");
  }

  return band;
}

export type TurnSavingsLabelOptions = TurnSavingsOptions & {
  ncpBenchmarkMode?: boolean;
};

export type TurnPromptTokenPair = {
  /** Tokens actually sent this turn (projected prompt + RAG + tools). */
  ecanTokens: number | null;
  /** Full client-history counterfactual baseline for the same turn. */
  baselineTokens: number | null;
};

export function turnPromptTokenPair(
  manifest: PlaneManifest,
  options?: TurnSavingsOptions,
): TurnPromptTokenPair {
  return {
    ecanTokens:
      manifest.estimatedPromptTokens ??
      manifest.ncpE?.estimatedPromptTokens ??
      null,
    baselineTokens:
      manifest.counterfactualPromptTokens ??
      options?.fallbackCounterfactualTokens ??
      null,
  };
}

/** Sum ECAN + baseline prompt totals across assistant turns (in order). */
export function accumulatePromptTokenTotals(
  manifests: PlaneManifest[],
): SessionPromptTokenPair {
  const promptTokenCounts = manifests
    .map((m) => m.estimatedPromptTokens ?? m.ncpE?.estimatedPromptTokens)
    .filter((n): n is number => typeof n === "number" && n > 0);
  const baselineTokenCounts = manifests
    .map((m, idx) => {
      const prior = manifests.slice(0, idx);
      const fallback = computeFallbackCounterfactualTokens(
        prior,
        m.promptMessageCount ?? 0,
      );
      return turnPromptTokenPair(m, {
        fallbackCounterfactualTokens: fallback,
      }).baselineTokens;
    })
    .filter((n): n is number => typeof n === "number" && n > 0);
  return {
    ecanTokens:
      promptTokenCounts.length > 0
        ? promptTokenCounts.reduce((a, b) => a + b, 0)
        : null,
    baselineTokens:
      baselineTokenCounts.length > 0
        ? baselineTokenCounts.reduce((a, b) => a + b, 0)
        : null,
  };
}

/** Running session totals through this assistant turn (inclusive). */
export function cumulativePromptTokenPairForTurn(
  manifestsThroughThisTurn: PlaneManifest[],
): TurnPromptTokenPair {
  return accumulatePromptTokenTotals(manifestsThroughThisTurn);
}

export function computeCumulativeSavingsPercent(
  pair: Pick<TurnPromptTokenPair, "ecanTokens" | "baselineTokens">,
): number | null {
  const { ecanTokens, baselineTokens } = pair;
  if (
    ecanTokens == null ||
    baselineTokens == null ||
    baselineTokens <= ecanTokens
  ) {
    return null;
  }
  return Math.min(99, Math.round((1 - ecanTokens / baselineTokens) * 100));
}

/** Tooltip for per-message chips showing running session prefill totals. */
export function formatCumulativeSavingsTooltip(
  manifestsThroughThisTurn: PlaneManifest[],
  options?: TurnSavingsLabelOptions,
): string | undefined {
  const pair = cumulativePromptTokenPairForTurn(manifestsThroughThisTurn);
  const { ecanTokens, baselineTokens } = pair;
  if (ecanTokens == null) return undefined;

  const turnCount = manifestsThroughThisTurn.length;
  const latest = manifestsThroughThisTurn[turnCount - 1];
  const projection = latest?.promptProjection ?? "full_history";
  const pct = computeCumulativeSavingsPercent(pair);

  const lines = [
    `Session prompt sent so far (through turn ${turnCount}): ~${ecanTokens} tokens — sum of actual LLM prefills on every assistant reply in this tab (each turn includes system, projection, tools, and tool-loop rounds).`,
  ];
  if (baselineTokens != null) {
    lines.push(
      `Full-chat baseline so far: ~${baselineTokens} tokens — same turns as if every message used full client history on pass 1 and inlined tool results.`,
    );
  }
  const latestSlices = latest?.ncpESlices;
  if (latestSlices?.sharedFloorPromptTokens != null) {
    lines.push(
      `Shared floor (system + tool schemas, latest turn): ~${latestSlices.sharedFloorPromptTokens} tokens — counts on both arms and dilutes short-tab %.`,
    );
    if (latestSlices.variableSliceEpsilon != null) {
      lines.push(
        `Variable-slice ε (history/OWM + tool bodies, latest turn): ~${Math.round(latestSlices.variableSliceEpsilon * 100)}%.`,
      );
    }
  }
  if (pct != null && pct > 0) {
    lines.push(`Estimated gross savings vs baseline so far: ~${pct}%.`);
  } else if (baselineTokens != null && ecanTokens > baselineTokens) {
    lines.push(
      "No net savings yet: ECAN path has used more prefill than the naive baseline so far.",
    );
  } else if (
    baselineTokens != null &&
    ecanTokens <= baselineTokens &&
    (pct == null || pct <= 0)
  ) {
    lines.push(
      "At floor: gross savings ≤0% or within noise — system/MCP dominate; check variable-slice ε or longer threads / tool offload.",
    );
  } else if (projection === "full_history") {
    lines.push(
      "ECAN projection is off (full history arm); savings vs full chat is expected to be ~0%.",
    );
  }
  const arm = options?.ncpBenchmarkMode && latest?.ncpBenchArm;
  if (arm) {
    lines.push(`NCP bench arm: ${arm}.`);
  }
  return lines.join(" ");
}

function formatTok(n: number): string {
  return `~${n.toLocaleString()}`;
}

export function formatTurnSavingsLabel(
  manifest: PlaneManifest,
  _savingsPercent: number | null,
  options?: TurnSavingsLabelOptions,
): string {
  const { ecanTokens, baselineTokens } = turnPromptTokenPair(manifest, options);
  const ecan =
    ecanTokens != null ? `ECAN ${formatTok(ecanTokens)}` : "ECAN —";
  const base =
    baselineTokens != null
      ? `BASELINE ${formatTok(baselineTokens)}`
      : "BASELINE —";
  return `${ecan} · ${base}`;
}

/** Tooltip copy for the savings chip (actual vs counterfactual baseline). */
export function formatTurnSavingsTooltip(
  manifest: PlaneManifest,
  savingsPercent: number | null,
  options?: TurnSavingsLabelOptions,
): string | undefined {
  const actual =
    manifest.estimatedPromptTokens ?? manifest.ncpE?.estimatedPromptTokens;
  const baseline =
    manifest.counterfactualPromptTokens ??
    options?.fallbackCounterfactualTokens;
  if (actual == null) return undefined;

  const projection = manifest.promptProjection ?? "full_history";
  const pct =
    savingsPercent ??
    (baseline != null && baseline > actual
      ? Math.min(99, Math.round((1 - actual / baseline) * 100))
      : null);

  const toolRounds = manifest.toolRoundCount ?? 0;
  const lines = [
    `Prompt sent this turn: ~${actual} tokens (sum of every LLM prefill this turn: first pass + ${toolRounds} tool round(s); includes system, OWM/history, RAG, and tool messages).`,
  ];
  if (baseline != null) {
    lines.push(
      `Baseline: ~${baseline} tokens (full client transcript on pass 1 + tool rounds as if every tool result were inlined).`,
    );
  } else {
    lines.push(
      "Full-chat baseline not available for this turn (session rollup may estimate on later turns).",
    );
  }
  const slices = manifest.ncpESlices;
  if (slices?.sharedFloorPromptTokens != null) {
    lines.push(
      `Shared floor: ~${slices.sharedFloorPromptTokens} tokens (system + tool schemas). Gross ε uses full T_in; variable-slice ε subtracts this floor.`,
    );
    if (slices.variableSliceEpsilon != null) {
      lines.push(
        `Variable-slice ε this turn: ~${Math.round(slices.variableSliceEpsilon * 100)}%.`,
      );
    }
    if (slices.grossEpsilon != null && slices.grossEpsilon > 0) {
      lines.push(
        `Gross ε this turn: ~${Math.round(slices.grossEpsilon * 100)}%.`,
      );
    }
  }
  if (pct != null && pct > 0) {
    lines.push(`Estimated gross savings vs full chat: ~${pct}%.`);
  } else if (baseline != null && actual > baseline) {
    lines.push(
      "No net savings this turn: retrieval and tools added more tokens than OWM projection removed.",
    );
  } else if (
    baseline != null &&
    actual <= baseline &&
    (pct == null || pct <= 0)
  ) {
    lines.push(
      "At floor: gross chip % is ≤0 or within noise — shared system/MCP dominates; expect growth on long threads and hybrid tool offload.",
    );
  } else if (projection === "full_history") {
    lines.push("ECAN projection is off (full history arm); savings vs full chat is expected to be ~0%.");
  }
  return lines.join(" ");
}

export function formatTurnAuditLabel(
  band: EcanAuditRiskBand,
  manifest: PlaneManifest,
): string {
  const blocked = manifest.p4.toolCallsBlocked ?? 0;
  if (band === "companion") {
    return blocked > 0 ? `Companion · ${blocked} blocked` : "Companion";
  }
  const base = ECAN_AUDIT_RISK_LABELS[band];
  if (blocked > 0) return `${base} · ${blocked} blocked`;
  return base;
}

export type EcanSessionIndicatorsContext = {
  preTurnAuditFailures?: number;
  delegationScopesLocked?: boolean;
  ncpBenchArm?: NcpBenchArm;
  ncpBenchmarkMode?: boolean;
};

export type SessionPromptTokenPair = {
  /** Sum of per-turn ECAN prompt tokens across the session. */
  ecanTokens: number | null;
  /** Sum of per-turn full-history baseline tokens across the session. */
  baselineTokens: number | null;
};

export type EcanSessionIndicatorsRollup = {
  auditRiskBand: EcanAuditRiskBand;
  cumulativeSavingsPercent: number | null;
  /** Sum of `estimatedPromptTokens` across assistant turns (session tab fallback). */
  accumulatedPromptTokens: number | null;
  /** Sum of counterfactual (or fallback) baseline tokens across assistant turns. */
  accumulatedBaselineTokens: number | null;
  assistantTurns: number;
  /** Latest NCP arm seen on assistant manifests (for tab label). */
  lastNcpBenchArm?: NcpBenchArm;
};

export function sessionPromptTokenPair(
  rollup: EcanSessionIndicatorsRollup,
): SessionPromptTokenPair {
  return {
    ecanTokens: rollup.accumulatedPromptTokens,
    baselineTokens: rollup.accumulatedBaselineTokens,
  };
}

/** Roll up assistant manifests + session-level audit signals for tab strip. */
export function rollupSessionEcanIndicators(
  manifests: PlaneManifest[],
  context?: EcanSessionIndicatorsContext,
): EcanSessionIndicatorsRollup {
  const assistantTurns = manifests.length;
  const preFailures = context?.preTurnAuditFailures ?? 0;

  if (assistantTurns === 0 && preFailures === 0 && !context?.delegationScopesLocked) {
    return {
      auditRiskBand: "companion",
      cumulativeSavingsPercent: null,
      accumulatedPromptTokens: null,
      accumulatedBaselineTokens: null,
      assistantTurns: 0,
    };
  }

  let auditRiskBand: EcanAuditRiskBand =
    assistantTurns === 0 ? "companion" : "low";

  if (assistantTurns > 0) {
    const bands = manifests.map((m) => computeTurnAuditRiskBand(m));
    auditRiskBand = bands.reduce(
      (max, b) => maxAuditRiskBand(max, b),
      "companion" as EcanAuditRiskBand,
    );
  }

  if (preFailures > 0) {
    auditRiskBand = maxAuditRiskBand(
      auditRiskBand,
      preFailures >= 2 ? "high" : "medium",
    );
  }
  if (context?.delegationScopesLocked) {
    auditRiskBand = maxAuditRiskBand(auditRiskBand, "medium");
  }

  const savings = manifests
    .map((m, idx) => {
      const prior = manifests.slice(0, idx);
      const fallback = computeFallbackCounterfactualTokens(prior, m.promptMessageCount ?? 0);
      return computeTurnSavingsPercent(m, { fallbackCounterfactualTokens: fallback });
    })
    .filter((p): p is number => p != null);

  const cumulativeSavingsPercent =
    savings.length > 0
      ? Math.round(savings.reduce((a, b) => a + b, 0) / savings.length)
      : null;

  const { ecanTokens: accumulatedPromptTokens, baselineTokens: accumulatedBaselineTokens } =
    accumulatePromptTokenTotals(manifests);

  const lastNcpBenchArm =
    context?.ncpBenchArm ??
    [...manifests].reverse().find((m) => m.ncpBenchArm)?.ncpBenchArm;

  return {
    auditRiskBand,
    cumulativeSavingsPercent,
    accumulatedPromptTokens,
    accumulatedBaselineTokens,
    assistantTurns,
    lastNcpBenchArm,
  };
}

/** Full-width bar above chat input (aria / compact string). */
export function formatSessionSavingsBarLabel(
  rollup: EcanSessionIndicatorsRollup,
  _context?: EcanSessionIndicatorsContext,
): string {
  const { ecanTokens, baselineTokens } = sessionPromptTokenPair(rollup);
  const ecan =
    ecanTokens != null ? `ECAN ${formatTok(ecanTokens)}` : "ECAN —";
  const base =
    baselineTokens != null
      ? `BASELINE ${formatTok(baselineTokens)}`
      : "BASELINE —";
  const n = rollup.assistantTurns;
  const turnSuffix =
    n > 0 ? ` · ${n} assistant turn${n === 1 ? "" : "s"}` : "";
  return `Session ${ecan} · ${base}${turnSuffix}`;
}

export function formatSessionSavingsTooltip(
  rollup: EcanSessionIndicatorsRollup,
  context?: EcanSessionIndicatorsContext,
): string {
  const lines: string[] = [
    "Session totals: sum of per-assistant-turn prompt sizes (ECAN vs full-history baseline).",
  ];
  const n = rollup.assistantTurns;
  if (n > 0) {
    lines.push(`${n} assistant turn${n === 1 ? "" : "s"} in this tab.`);
  }
  const arm = context?.ncpBenchArm ?? rollup.lastNcpBenchArm;
  if (context?.ncpBenchmarkMode && arm) {
    lines.push(`NCP benchmark arm: ${NCP_BENCH_ARM_SHORT[arm]}.`);
  }
  if (
    rollup.cumulativeSavingsPercent != null &&
    rollup.cumulativeSavingsPercent > 0
  ) {
    lines.push(
      `Average per-turn savings vs baseline: ~${rollup.cumulativeSavingsPercent}%.`,
    );
  }
  const { ecanTokens, baselineTokens } = sessionPromptTokenPair(rollup);
  if (ecanTokens != null && baselineTokens != null && baselineTokens > ecanTokens) {
    const pct = Math.min(
      99,
      Math.round((1 - ecanTokens / baselineTokens) * 100),
    );
    lines.push(`Cumulative session savings vs summed baseline: ~${pct}%.`);
  }
  return lines.join(" ");
}

export function formatSessionSavingsMicroLabel(
  rollup: EcanSessionIndicatorsRollup,
  context?: EcanSessionIndicatorsContext,
): string | null {
  const show =
    rollup.assistantTurns > 0 ||
    (context?.preTurnAuditFailures ?? 0) > 0 ||
    context?.delegationScopesLocked;
  if (!show) return null;

  const arm =
    context?.ncpBenchmarkMode && (context.ncpBenchArm ?? rollup.lastNcpBenchArm)
      ? `${NCP_BENCH_ARM_SHORT[context.ncpBenchArm ?? rollup.lastNcpBenchArm!]} · `
      : "";

  const { ecanTokens, baselineTokens } = sessionPromptTokenPair(rollup);
  const ecan =
    ecanTokens != null ? `ECAN ${formatTok(ecanTokens)}` : "ECAN —";
  const base =
    baselineTokens != null
      ? `BASELINE ${formatTok(baselineTokens)}`
      : "BASELINE —";
  return `${arm}${ecan} · ${base}`;
}

export function formatSessionRiskMicroLabel(
  rollup: EcanSessionIndicatorsRollup,
  context?: EcanSessionIndicatorsContext,
): string {
  if (!sessionHasIndicatorSignals(rollup.assistantTurns, context)) {
    return "—";
  }
  return ECAN_AUDIT_RISK_LABELS[rollup.auditRiskBand];
}

export function sessionHasIndicatorSignals(
  assistantTurns: number,
  context?: EcanSessionIndicatorsContext,
): boolean {
  return (
    assistantTurns > 0 ||
    (context?.preTurnAuditFailures ?? 0) > 0 ||
    Boolean(context?.delegationScopesLocked)
  );
}