import { describe, expect, it } from "vitest";
import { assurancePresets, type CompetenceProgramTemplate } from "@ecan-framework/core";
import { expectedProgramTemplateSignature } from "./competence-catalog-signing.js";
import { auditSignedProgramTemplate } from "./signed-competence-audit.js";

const template: CompetenceProgramTemplate = {
  version: 1,
  intent: "tool_task",
  retrieve: { enabled: false, maxK: 1, maxDatasetCount: 0 },
  tools: { enabled: true, maxMcpServerCount: 0 },
};

describe("auditSignedProgramTemplate", () => {
  it("skips when requireSignedCompetencies is false", () => {
    const r = auditSignedProgramTemplate({
      assurance: assurancePresets.baseline,
      signingKey: "test-key",
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.skipped).toBe(true);
  });

  it("accepts a valid HMAC", () => {
    const key = "test-key";
    const competenceId = "void.program.file-child.v1";
    const signature = expectedProgramTemplateSignature(key, competenceId, template);
    const r = auditSignedProgramTemplate({
      assurance: {
        ...assurancePresets.highAssurance,
        requireSignedCompetencies: true,
      },
      signingKey: key,
      competenceId,
      template,
      signature,
    });
    expect(r.ok).toBe(true);
  });

  it("rejects a bad signature", () => {
    const r = auditSignedProgramTemplate({
      assurance: {
        ...assurancePresets.highAssurance,
        requireSignedCompetencies: true,
      },
      signingKey: "test-key",
      competenceId: "void.program.file-child.v1",
      template,
      signature: "deadbeef",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.riskCode).toBe("signed_competence_invalid");
  });
});
