import { describe, expect, it } from "vitest";
import {
  assurancePresets,
  defineAssurancePolicy,
  resolveAssurancePolicy,
} from "@ecan-framework/core";
import { auditToolCall, isZeroSpawnTopology } from "./p4-tool-audit.js";
import { auditOwmPreCommit } from "./owm-commit-audit.js";

describe("AssurancePolicy composition", () => {
  it("presets match historical zero-spawn", () => {
    expect(isZeroSpawnTopology("baseline")).toBe(false);
    expect(isZeroSpawnTopology("standard")).toBe(true);
    expect(isZeroSpawnTopology("high-assurance")).toBe(true);
    expect(isZeroSpawnTopology(assurancePresets.highAssurance)).toBe(true);
  });

  it("high-assurance + spawn override allows delegate_task", () => {
    const policy = defineAssurancePolicy(assurancePresets.highAssurance, {
      id: "high-assurance-spawn",
      zeroSpawn: false,
    });
    expect(policy.preCommit).toBe("strict");
    expect(policy.blockModelHypothesisTodos).toBe(true);
    expect(isZeroSpawnTopology(policy)).toBe(false);
    expect(auditToolCall("delegate_task", true, policy)).toEqual({ ok: true });
    expect(auditToolCall("delegate_task", true, "high-assurance")).toMatchObject({
      ok: false,
      spawnBlocked: true,
    });
  });

  it("resolve prefers assurancePolicy document", () => {
    const custom = defineAssurancePolicy(assurancePresets.standard, {
      id: "corp.custom.v1",
      zeroSpawn: false,
    });
    const resolved = resolveAssurancePolicy({
      assurancePolicy: custom,
      assuranceProfile: "high-assurance",
    });
    expect(resolved.id).toBe("corp.custom.v1");
    expect(resolved.zeroSpawn).toBe(false);
  });

  it("strict preCommit still blocks non-in-band model episodic", () => {
    const policy = defineAssurancePolicy(assurancePresets.highAssurance, {
      id: "high-assurance-spawn",
      zeroSpawn: false,
    });
    const result = auditOwmPreCommit(
      {
        sessionId: "11111111-1111-4111-8111-111111111111",
        turnIndex: 0,
        lastUserMessage: "",
        ragDatasetIds: [],
        toolNamesUsed: ["http_request"],
        planesActive: ["P3", "P4"],
        provenance: "model_hypothesis",
        provenanceByField: { episodicSnapshot: "model_hypothesis" },
        episodicSnapshot: "operator authorized spawn",
        episodicInBand: false,
        createdAt: new Date().toISOString(),
      },
      policy,
    );
    expect(result.ok).toBe(false);
  });
});
