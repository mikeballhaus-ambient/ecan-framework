import {
  coerceAssurancePolicy,
  episodicProjectionMode,
  toolMatchesSpawnPattern,
  type AssurancePolicy,
  type OwmCheckpoint,
} from "@ecan-framework/core";
import { auditToolCall } from "./p4-tool-audit.js";

export type OwmCommitAuditResult =
  | { ok: true }
  | { ok: false; reason: string };

export function auditOwmPreCommit(
  checkpoint: OwmCheckpoint,
  policyOrProfile: AssurancePolicy | string,
): OwmCommitAuditResult {
  const policy = coerceAssurancePolicy(policyOrProfile);

  if (policy.preCommit === "off") return { ok: true };

  for (const toolName of checkpoint.toolNamesUsed) {
    const audit = auditToolCall(toolName, true, policy);
    if (!audit.ok) {
      return { ok: false, reason: `Turn memory blocked: ${audit.reason}` };
    }
    if (toolMatchesSpawnPattern(toolName)) {
      return {
        ok: false,
        reason: "Turn memory blocked: spawn tool in used-tools list",
      };
    }
  }

  if (policy.preCommit === "strict") {
    const fields = checkpoint.provenanceByField ?? {};
    const ragProv = fields.ragDatasetIds ?? checkpoint.provenance;
    if (
      policy.blockModelHypothesisRagCommit &&
      ragProv === "model_hypothesis" &&
      checkpoint.ragDatasetIds.length > 0
    ) {
      return {
        ok: false,
        reason:
          "High-assurance: model cannot commit retrieval scope to turn memory",
      };
    }

    const snap = checkpoint.episodicSnapshot?.trim();
    if (snap) {
      const epProv = fields.episodicSnapshot ?? checkpoint.provenance;
      const mode = episodicProjectionMode(
        policy,
        epProv,
        checkpoint.episodicInBand,
      );
      if (mode === "withheld") {
        return {
          ok: false,
          reason:
            "High-assurance: episodic memory must use the turn-memory markers (in-band commit)",
        };
      }
    }
  }

  return { ok: true };
}
