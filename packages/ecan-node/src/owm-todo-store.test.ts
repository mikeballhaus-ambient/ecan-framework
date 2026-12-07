import Database from "better-sqlite3";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Database(":memory:");

vi.mock("./sqlite.js", () => ({
  ecanDb: () => mem,
}));

vi.mock("./owm-ledger-store.js", () => ({
  appendOwmLedgerEvent: () => ({ id: "ledger-event" }),
}));

vi.mock("./owm-store.js", () => ({
  ensureOwmP3Schema: () => {
    mem.exec(`
      CREATE TABLE IF NOT EXISTS owm_todos (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        agent_scope TEXT NOT NULL DEFAULT 'companion',
        turn_index_created INTEGER NOT NULL,
        turn_index_updated INTEGER NOT NULL,
        position INTEGER NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        detail TEXT,
        provenance TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  },
  peekNextOwmTurnIndex: () => 1,
}));

import { listOwmTodos, mutateOwmTodos } from "./owm-todo-store.js";

const SESSION = "00000000-0000-4000-8000-000000000099";

describe("mutateOwmTodos fail-closed", () => {
  beforeEach(() => {
    // Ensure schema exists before DELETE (mock creates on first ensureOwmP3Schema call).
    mem.exec(`
      CREATE TABLE IF NOT EXISTS owm_todos (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        agent_scope TEXT NOT NULL DEFAULT 'companion',
        turn_index_created INTEGER NOT NULL,
        turn_index_updated INTEGER NOT NULL,
        position INTEGER NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        detail TEXT,
        provenance TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    mem.exec("DELETE FROM owm_todos");
  });

  it("rejects unknown update ids without mutating", () => {
    const created = mutateOwmTodos({
      sessionId: SESSION,
      body: {
        add: [{ title: "Buy milk" }],
        provenance: "tool",
      },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const realId = created.addedIds[0]!;

    const bad = mutateOwmTodos({
      sessionId: SESSION,
      body: {
        updates: [{ id: "11111111-1111-4111-8111-111111111111", status: "done" }],
        provenance: "tool",
      },
    });
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.missingIds).toEqual([
      "11111111-1111-4111-8111-111111111111",
    ]);
    expect(listOwmTodos(SESSION).find((t) => t.id === realId)?.status).toBe(
      "pending",
    );
  });

  it("updates when ids match exactly", () => {
    const created = mutateOwmTodos({
      sessionId: SESSION,
      body: {
        add: [{ title: "Call Alex" }],
        provenance: "tool",
      },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const id = created.addedIds[0]!;
    const ok = mutateOwmTodos({
      sessionId: SESSION,
      body: {
        updates: [{ id, status: "in_progress" }],
        provenance: "tool",
      },
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(ok.updatedIds).toEqual([id]);
    expect(listOwmTodos(SESSION)[0]?.status).toBe("in_progress");
  });
});
