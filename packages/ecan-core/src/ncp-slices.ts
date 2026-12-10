import type { NcpESlices } from "./ecan.js";

/** Gross vs variable-slice ε given shared system+tools floor. */
export function buildNcpESlices(input: {
  actualPromptTokens: number;
  baselinePromptTokens: number;
  sharedFloorPromptTokens: number;
}): NcpESlices {
  const floor = Math.max(0, input.sharedFloorPromptTokens);
  const actual = Math.max(0, input.actualPromptTokens);
  const baseline = Math.max(0, input.baselinePromptTokens);
  const variableSliceActualTokens = Math.max(0, actual - floor);
  const variableSliceBaselineTokens = Math.max(0, baseline - floor);
  const grossEpsilon =
    baseline > 0 && baseline >= actual
      ? Math.min(1, Math.max(0, 1 - actual / baseline))
      : baseline > 0 && actual > baseline
        ? 0
        : null;
  const variableSliceEpsilon =
    variableSliceBaselineTokens > 0 &&
    variableSliceBaselineTokens >= variableSliceActualTokens
      ? Math.min(
          1,
          Math.max(0, 1 - variableSliceActualTokens / variableSliceBaselineTokens),
        )
      : variableSliceBaselineTokens > 0 &&
          variableSliceActualTokens > variableSliceBaselineTokens
        ? 0
        : null;
  return {
    sharedFloorPromptTokens: floor,
    variableSliceActualTokens,
    variableSliceBaselineTokens,
    grossEpsilon,
    variableSliceEpsilon,
  };
}

export function estimateSharedFloorPromptTokens(input: {
  systemContent: string;
  toolsJson: string;
}): number {
  const chars = input.systemContent.length + input.toolsJson.length;
  return Math.max(0, Math.ceil(chars / 4));
}
