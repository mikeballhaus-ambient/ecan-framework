import { describe, expect, it } from "vitest";
import { inferCompetenceIntentFromScope } from "./competence-intent.js";

describe("inferCompetenceIntentFromScope", () => {
  const dataset = "00000000-0000-4000-8000-000000000001";
  const mcp = "00000000-0000-4000-8000-000000000002";

  it("tool_task when tools on and no knowledge scope", () => {
    expect(
      inferCompetenceIntentFromScope({
        useRag: false,
        datasetIdsInScope: [],
        toolsActive: true,
        mcpServerIdsInScope: [mcp],
      }),
    ).toBe("tool_task");
  });

  it("answer when RAG and tools are both allowed", () => {
    expect(
      inferCompetenceIntentFromScope({
        useRag: true,
        datasetIdsInScope: [dataset],
        toolsActive: true,
        mcpServerIdsInScope: [mcp],
      }),
    ).toBe("answer");
  });

  it("answer when only RAG is allowed", () => {
    expect(
      inferCompetenceIntentFromScope({
        useRag: true,
        datasetIdsInScope: [dataset],
        toolsActive: false,
        mcpServerIdsInScope: [],
      }),
    ).toBe("answer");
  });

  it("answer when neither tools nor datasets are in scope", () => {
    expect(
      inferCompetenceIntentFromScope({
        useRag: false,
        datasetIdsInScope: [],
        toolsActive: false,
        mcpServerIdsInScope: [],
      }),
    ).toBe("answer");
  });
});