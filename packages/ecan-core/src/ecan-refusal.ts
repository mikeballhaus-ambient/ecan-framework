/**
 * Standard model-facing refusal payload for P4 / assurance denials.
 */
export function formatEcanRefusal(verdict: {
  allowed: boolean;
  reason?: string;
  code?: string;
  [key: string]: unknown;
}): string {
  const reason =
    typeof verdict.reason === "string" && verdict.reason.trim()
      ? verdict.reason.trim()
      : "ecan_policy_denied";
  const code =
    typeof verdict.code === "string" && verdict.code.trim()
      ? verdict.code.trim()
      : "denied";
  return JSON.stringify({
    ok: false,
    error: "ecan_refused",
    code,
    reason,
  });
}
