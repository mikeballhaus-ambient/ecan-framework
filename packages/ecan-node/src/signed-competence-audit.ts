import type {
  AssurancePolicy,
  CompetenceProgramTemplate,
  ProgramTemplateCatalogEntry,
} from "@ecan-framework/core";
import { coerceAssurancePolicy } from "@ecan-framework/core";
import {
  expectedProgramTemplateSignature,
  verifySignatureHex,
} from "./competence-catalog-signing.js";

export type SignedCompetenceAuditInput = {
  /** Resolved assurance policy or legacy profile string. */
  assurance: AssurancePolicy | string;
  /** HMAC key used when the catalog entry was signed (host-owned secret). */
  signingKey: string;
  /** Program template catalog row (or equivalent fields). */
  entry?: Pick<
    ProgramTemplateCatalogEntry,
    "competenceId" | "template" | "signature"
  > | null;
  /** Convenience when entry is not assembled yet. */
  competenceId?: string;
  template?: CompetenceProgramTemplate;
  signature?: string;
};

export type SignedCompetenceAuditResult =
  | { ok: true; skipped?: boolean }
  | { ok: false; reason: string; riskCode: string };

/**
 * When `requireSignedCompetencies` is true, verify the program-template catalog HMAC.
 * Hosts supply the signing key and catalog row; this helper is fail-closed.
 */
export function auditSignedProgramTemplate(
  input: SignedCompetenceAuditInput,
): SignedCompetenceAuditResult {
  const policy = coerceAssurancePolicy(input.assurance, "baseline");

  if (!policy.requireSignedCompetencies) {
    return { ok: true, skipped: true };
  }

  const competenceId =
    input.entry?.competenceId ?? input.competenceId?.trim() ?? "";
  const template = input.entry?.template ?? input.template;
  const signature = input.entry?.signature ?? input.signature ?? "";

  if (!competenceId || !template || !signature) {
    return {
      ok: false,
      reason:
        "AssurancePolicy requireSignedCompetencies: missing program template catalog entry or signature",
      riskCode: "signed_competence_missing",
    };
  }

  if (!input.signingKey) {
    return {
      ok: false,
      reason:
        "AssurancePolicy requireSignedCompetencies: host signing key not configured",
      riskCode: "signed_competence_no_key",
    };
  }

  const expected = expectedProgramTemplateSignature(
    input.signingKey,
    competenceId,
    template,
  );
  if (!verifySignatureHex(expected, signature)) {
    return {
      ok: false,
      reason: `Program template signature invalid for ${competenceId}`,
      riskCode: "signed_competence_invalid",
    };
  }

  return { ok: true };
}
