import { describe, expect, it } from "vitest";
import {
  OWM_DEFAULT_AGENT_SCOPE,
  filterCheckpointsByAgentScope,
  resolveOwmAgentScope,
} from "./owm-session-scope.js";

describe("owm session scope", () => {
  it("defaults empty scope to companion", () => {
    expect(resolveOwmAgentScope()).toBe(OWM_DEFAULT_AGENT_SCOPE);
    expect(resolveOwmAgentScope("")).toBe(OWM_DEFAULT_AGENT_SCOPE);
    expect(resolveOwmAgentScope("root")).toBe("root");
  });

  it("filters checkpoints by scope", () => {
    const list = [
      { agentScope: "root", turnIndex: 0 },
      { agentScope: "root.c1", turnIndex: 0 },
      { turnIndex: 1 },
    ];
    expect(filterCheckpointsByAgentScope(list, "root")).toHaveLength(1);
    expect(filterCheckpointsByAgentScope(list, "root.c1")[0]?.turnIndex).toBe(0);
    expect(filterCheckpointsByAgentScope(list, undefined)).toHaveLength(1);
  });
});