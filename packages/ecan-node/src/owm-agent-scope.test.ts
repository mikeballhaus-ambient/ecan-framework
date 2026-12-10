import Database from "better-sqlite3";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureEcanSqlite } from "./sqlite.js";
import {
  commitOwmCheckpoint,
  ensureOwmP3Schema,
  peekNextOwmTurnIndex,
} from "./owm-store.js";
import { listOwmCheckpoints } from "./owm-read.js";
import { coerceAssurancePolicy } from "@ecan-framework/core";
import { listOwmLedgerEvents } from "./owm-ledger-store.js";
import { mutateOwmTodos } from "./owm-todo-store.js";

const mem = new Database(":memory:");
configureEcanSqlite(() => mem);

vi.mock("./sqlite.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./sqlite.js")>();
  return { ...actual, ecanDb: () => mem };
});

const SESSION = "aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee";

describe("OWM agent scope partition", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_checkpoints");
    mem.exec("DELETE FROM owm_ledger_events");
    mem.exec("DELETE FROM owm_todos");
  });

  it("keeps independent turn indices per agentScope", () => {
    const policy = coerceAssurancePolicy("baseline");
    commitOwmCheckpoint({
      sessionId: SESSION,
      agentScope: "root",
      lastUserMessage: "u",
      ragDatasetIds: [],
      toolNamesUsed: ["manage_todos"],
      planesActive: ["P3"],
      assuranceProfile: policy,
      episodicSnapshot: "Tools requested: manage_todos",
      episodicSnapshotProvenance: "tool",
      episodicInBand: true,
    });
    commitOwmCheckpoint({
      sessionId: SESSION,
      agentScope: "root.c1",
      lastUserMessage: "child",
      ragDatasetIds: [],
      toolNamesUsed: ["read_text_file"],
      planesActive: ["P3"],
      assuranceProfile: policy,
      episodicSnapshot: "Tools requested: read_text_file",
      episodicSnapshotProvenance: "tool",
      episodicInBand: true,
    });
    commitOwmCheckpoint({
      sessionId: SESSION,
      agentScope: "root",
      lastUserMessage: "u2",
      ragDatasetIds: [],
      toolNamesUsed: ["delegate_task"],
      planesActive: ["P3"],
      assuranceProfile: policy,
      episodicSnapshot: "Tools requested: delegate_task",
      episodicSnapshotProvenance: "tool",
      episodicInBand: true,
    });

    const root = listOwmCheckpoints(SESSION, 20, "root");
    const child = listOwmCheckpoints(SESSION, 20, "root.c1");
    expect(root).toHaveLength(2);
    expect(child).toHaveLength(1);
    expect(root[0]?.turnIndex).toBe(0);
    expect(root[1]?.turnIndex).toBe(1);
    expect(child[0]?.turnIndex).toBe(0);
    expect(child[0]?.episodicSnapshot).toContain("read_text_file");
    expect(root.every((c) => !String(c.episodicSnapshot).includes("read_text_file"))).toBe(
      true,
    );
  });

  it("scopes mutateOwmTodos turn index, position, and ledger per agentScope", () => {
    commitOwmCheckpoint({
      sessionId: SESSION,
      agentScope: "root",
      lastUserMessage: "u",
      ragDatasetIds: [],
      toolNamesUsed: ["manage_todos"],
      planesActive: ["P3"],
      assuranceProfile: coerceAssurancePolicy("baseline"),
      episodicSnapshot: "parent turn",
      episodicSnapshotProvenance: "tool",
      episodicInBand: true,
    });
    expect(peekNextOwmTurnIndex(SESSION, "root")).toBe(1);
    expect(peekNextOwmTurnIndex(SESSION, "root.c1")).toBe(0);

    const parent = mutateOwmTodos({
      sessionId: SESSION,
      agentScope: "root",
      body: { add: [{ title: "Parent todo" }], provenance: "tool" },
    });
    expect(parent.ok).toBe(true);
    if (!parent.ok) return;

    const child = mutateOwmTodos({
      sessionId: SESSION,
      agentScope: "root.c1",
      body: { add: [{ title: "Child todo" }], provenance: "tool" },
    });
    expect(child.ok).toBe(true);
    if (!child.ok) return;

    const rootTodos = parent.todos.filter(
      (t) => (t.agentScope ?? "companion") === "root",
    );
    const childTodos = child.todos.filter(
      (t) => (t.agentScope ?? "companion") === "root.c1",
    );
    expect(rootTodos[0]?.position).toBe(0);
    expect(childTodos[0]?.position).toBe(0);
    expect(rootTodos[0]?.turnIndexCreated).toBe(0);
    expect(childTodos[0]?.turnIndexCreated).toBe(0);

    const ledger = listOwmLedgerEvents(SESSION, 20, "root.c1");
    expect(ledger.some((e) => e.eventType === "todo_mutate")).toBe(true);
    expect(listOwmLedgerEvents(SESSION, 20, "root").length).toBeGreaterThan(0);
  });
});