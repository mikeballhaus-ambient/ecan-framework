import { describe, expect, it } from "vitest";
import {
  buildDelegationExhaustionSteering,
  OWM_CRITICAL_CHILD_FINISHED_FAILURE,
  OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED,
} from "./delegation-exhaustion-steering.js";

describe("buildDelegationExhaustionSteering", () => {
  it("emits Critical spawn budget copy when spawnRemaining is 0 and spawnMax > 0", () => {
    const text = buildDelegationExhaustionSteering({
      spawnRemaining: 0,
      spawnMax: 2,
    });
    expect(text).toContain("**Critical: spawn budget exhausted**");
    expect(text).toBe(OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED);
  });

  it("emits Critical spawn budget from digest error=spawn_budget_exceeded", () => {
    const text = buildDelegationExhaustionSteering({
      spawnRemaining: 1,
      spawnMax: 2,
      ledgerPointers: [
        {
          ledgerEventId: "e1",
          turnIndex: 3,
          toolName: "delegate_task",
          ok: false,
          digestSummary: "delegate_task error=spawn_budget_exceeded",
        },
      ],
    });
    expect(text).toContain("**Critical: spawn budget exhausted**");
  });

  it("mentions open spawn todos when budget exhausted", () => {
    const text = buildDelegationExhaustionSteering({
      spawnUsed: 2,
      spawnMax: 2,
      todos: [{ id: "s2", status: "pending", title: "delegate_task child 2 retry" }],
    });
    expect(text).toContain("**Critical: spawn budget exhausted**");
    expect(text).toMatch(/Open spawn\/delegate checklist/i);
  });

  it("emits Critical child failure when digest status=failure", () => {
    const text = buildDelegationExhaustionSteering({
      spawnRemaining: 1,
      spawnMax: 2,
      ledgerPointers: [
        {
          ledgerEventId: "e1",
          turnIndex: 2,
          toolName: "delegate_task",
          ok: true,
          digestSummary:
            "delegate_task child root.c2 status=failure — Turn budget exhausted",
        },
      ],
    });
    expect(text).toBe(OWM_CRITICAL_CHILD_FINISHED_FAILURE);
    expect(text).toContain("**Critical: child finished with failure / turn budget**");
  });

  it("prefers spawn-budget copy over child-failure when both apply", () => {
    const text = buildDelegationExhaustionSteering({
      spawnRemaining: 0,
      spawnMax: 2,
      ledgerPointers: [
        {
          ledgerEventId: "e1",
          turnIndex: 2,
          toolName: "delegate_task",
          ok: true,
          digestSummary: "delegate_task child root.c2 status=failure — x",
        },
      ],
    });
    expect(text).toContain("**Critical: spawn budget exhausted**");
    expect(text).not.toContain("child finished with failure");
  });

  it("returns empty when maxSpawns is 0 even if remaining is 0", () => {
    expect(
      buildDelegationExhaustionSteering({ spawnRemaining: 0, spawnMax: 0 }),
    ).toBe("");
  });

  it("returns empty with no signals", () => {
    expect(
      buildDelegationExhaustionSteering({
        spawnRemaining: 2,
        spawnMax: 2,
        ledgerPointers: [
          {
            ledgerEventId: "e1",
            turnIndex: 1,
            toolName: "delegate_task",
            ok: true,
            digestSummary: "delegate_task child root.c1 status=success — ok",
          },
        ],
      }),
    ).toBe("");
  });
});
