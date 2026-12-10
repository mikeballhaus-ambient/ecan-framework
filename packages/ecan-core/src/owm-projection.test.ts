import { describe, expect, it } from "vitest";
import { buildNeuralMemoryHintsSection } from "./owm-neural-memory-hints.js";
import { buildOwmProjectionBlock } from "./owm-projection-policy.js";
import { chooseOwmMemoryBody, tightenEpisodicVerbiage } from "./owm-projection-efficiency.js";
import { reconcileMemoryBodyWithToolNames } from "./owm-episodic-ground-truth.js";
import {
  OWM_CURRENT_USER_DIVIDER,
  maxOwmSectionCharsForInvariant,
  naivePriorTranscriptChars,
  shrinkOwmProjectionBlock,
} from "./owm-projection-budget.js";
import type { OwmCheckpoint } from "./ecan.js";

describe("OWM neural memory hints", () => {
  it("includes todos and ledger pointers under cap", () => {
    const block = buildNeuralMemoryHintsSection({
      todos: [
        { id: "11111111-1111-1111-1111-111111111111", status: "pending", title: "Buy milk" },
      ],
      ledgerPointers: [
        {
          ledgerEventId: "22222222-2222-2222-2222-222222222222",
          turnIndex: 0,
          toolName: "todo_add",
          ok: true,
          byteLen: 1200,
        },
      ],
    });
    expect(block).toContain("memory_ledger_get");
    expect(block).toContain("todo_add");
    expect(block).toContain("Buy milk");
    expect(block).toContain("11111111-1111-1111-1111-111111111111");
    expect(block).not.toContain("id=11111111…");
  });

  it("renders digestSummary and host tool names", () => {
    const block = buildNeuralMemoryHintsSection({
      todoToolName: "manage_todos",
      recallToolName: "memory_get",
      ledgerPointers: [
        {
          ledgerEventId: "33333333-3333-3333-3333-333333333333",
          turnIndex: 2,
          toolName: "read_path",
          ok: true,
          digestSummary: "file secrets.txt preview=KEY=…",
        },
      ],
    });
    expect(block).toContain("manage_todos");
    expect(block).toContain("memory_get");
    expect(block).toContain("secrets.txt");
    expect(block).toContain("read_path");
  });

  it("projects closed todos with ids while opens remain", () => {
    const block = buildNeuralMemoryHintsSection({
      todoToolName: "manage_todos",
      todos: [
        { id: "todo-list-tools", status: "done", title: "list tools — done when listed" },
        {
          id: "todo-submit-result",
          status: "pending",
          title: "submit_result — done when called",
        },
      ],
    });
    expect(block).toContain("1 open (0 in_progress, 1 pending), 1 closed");
    expect(block).toContain("id=todo-submit-result");
    expect(block).toContain("id=todo-list-tools");
    expect(block).toMatch(/\[pending\].*todo-submit-result/);
    expect(block).toMatch(/\[done\].*todo-list-tools/);
    // Preserves host checklist order (not open-before-closed sort).
    expect(block.indexOf("todo-list-tools")).toBeLessThan(
      block.indexOf("todo-submit-result"),
    );
  });
});

describe("OWM episodic ground truth", () => {
  it("strips false tool claims when toolNamesUsed is empty", () => {
    const fake = `- User goal: Mark buy milk done
- Actions taken: Updated todo statuses using Session_todos__todo_set_status
- Tools used: Session_todos__todo_set_status
- Unresolved questions: None`;
    const out = reconcileMemoryBodyWithToolNames(fake, []);
    expect(out).not.toMatch(/todo_set_status/);
    expect(out).toContain("no successful MCP calls");
    expect(out).toContain("User goal");
  });

  it("buildOwmProjectionBlock corrects stored checkpoint with false tools", () => {
    const checkpoints: OwmCheckpoint[] = [
      {
        sessionId: "33333333-3333-3333-3333-333333333333",
        turnIndex: 1,
        lastUserMessage: "mark todos",
        ragDatasetIds: [],
        toolNamesUsed: [],
        planesActive: ["p3"],
        provenance: "model_hypothesis",
        episodicSnapshot: `- Tools used: todo_set_status`,
        assistantPublicText: "Here is how to use todo_set_status...",
        episodicInBand: true,
        createdAt: new Date().toISOString(),
      },
    ];
    const built = buildOwmProjectionBlock(checkpoints, {
      assuranceProfile: "standard",
    });
    expect(built.block).toMatch(/host recorded no successful MCP/);
    expect(built.block).not.toContain("Tools used: todo_set_status");
  });
});

describe("OWM projection efficiency", () => {
  it("prefers shorter episodic over full assistant", () => {
    const pub = "A".repeat(2000);
    const ep = tightenEpisodicVerbiage("User asked for todos.\nTools OK: todo_add.");
    const body = chooseOwmMemoryBody(ep, pub);
    expect(body!.length).toBeLessThan(pub.length);
  });

  it("projects hints with checkpoints under naive multi-turn size", () => {
    const checkpoints: OwmCheckpoint[] = [
      {
        sessionId: "33333333-3333-3333-3333-333333333333",
        turnIndex: 0,
        lastUserMessage: "add todos",
        ragDatasetIds: [],
        toolNamesUsed: ["todo_add"],
        planesActive: ["p3"],
        provenance: "orchestrator",
        episodicSnapshot: "User: add todos\nTools OK: todo_add.",
        assistantPublicText: "Sure, I added your todos.".padEnd(800, "x"),
        createdAt: new Date().toISOString(),
      },
    ];
    const built = buildOwmProjectionBlock(checkpoints, {
      assuranceProfile: "standard",
      neuralMemoryHints: {
        ledgerPointers: [
          {
            ledgerEventId: "44444444-4444-4444-4444-444444444444",
            turnIndex: 0,
            toolName: "todo_add",
            ok: true,
            byteLen: 900,
          },
        ],
      },
    });
    expect(built.block).toContain("Neural memory");
    expect(built.block.length).toBeLessThan(500);
  });

  it("OWM section uses absolute budget and stays below fat prior transcript", () => {
    const convo = [
      { role: "user", content: "add todos" },
      { role: "assistant", content: "done " + "x".repeat(4000) },
      { role: "user", content: "next" },
    ];
    const prior = naivePriorTranscriptChars(convo, "next");
    expect(prior).toBe("add todos".length + 4005);
    const checkpoints: OwmCheckpoint[] = [
      {
        sessionId: "33333333-3333-3333-3333-333333333333",
        turnIndex: 0,
        lastUserMessage: "add todos",
        ragDatasetIds: [],
        toolNamesUsed: ["todo_add"],
        planesActive: ["p3"],
        provenance: "orchestrator",
        episodicSnapshot: "User: add todos\nTools OK: todo_add.",
        assistantPublicText: "done " + "x".repeat(4000),
        createdAt: new Date().toISOString(),
      },
    ];
    const built = buildOwmProjectionBlock(checkpoints, {
      assuranceProfile: "standard",
      neuralMemoryHints: {
        todos: [{ id: "11111111-1111-1111-1111-111111111111", status: "pending", title: "a" }],
        ledgerPointers: [
          {
            ledgerEventId: "22222222-2222-2222-2222-222222222222",
            turnIndex: 0,
            toolName: "todo_add",
            ok: true,
            byteLen: 900,
          },
        ],
      },
    });
    expect(built.block.length).toBeLessThanOrEqual(6000);
    expect(
      built.block.length + OWM_CURRENT_USER_DIVIDER.length + "next".length,
    ).toBeLessThan(prior + "next".length);
    // Absolute budget (not ≤-prior invariant): episodic stays short vs fat public text.
    expect(built.block.length).toBeLessThan(prior);
    expect(maxOwmSectionCharsForInvariant(prior)).toBe(
      prior - OWM_CURRENT_USER_DIVIDER.length,
    );
  });
});

describe("shrinkOwmProjectionBlock", () => {
  it("never drops neural memory digests; shrinks turn lines instead", () => {
    const digests = Array.from({ length: 20 }, (_, i) =>
      `  - T${i} catalog_probe — DENY "t${i}" owmLedgerId=id-${i}`,
    ).join("\n");
    const block =
      "[Earlier turns — use only the facts below; do not invent beyond this section.]\n" +
      "[Neural memory — authoritative host state]\n" +
      `• Offloaded tool results (20):\n${digests}\n` +
      "\n• Turn 0 summary:\n" +
      "long ".repeat(80) +
      "\n• Turn 1 summary:\nmore";
    const shrunk = shrinkOwmProjectionBlock(block, 800);
    expect(shrunk).toContain("Neural memory");
    expect(shrunk).toContain('DENY "t0"');
    expect(shrunk).toContain('DENY "t19"');
  });
});