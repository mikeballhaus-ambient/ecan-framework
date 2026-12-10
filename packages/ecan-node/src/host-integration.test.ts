import Database from "better-sqlite3";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createToolRegistry,
  registerTool,
  coerceAssurancePolicy,
} from "@ecan-framework/core";

const mem = new Database(":memory:");

vi.mock("./sqlite.js", () => ({
  ecanDb: () => mem,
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
      CREATE TABLE IF NOT EXISTS owm_ledger_events (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        turn_index INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS owm_checkpoints (
        session_id TEXT NOT NULL,
        turn_index INTEGER NOT NULL,
        PRIMARY KEY (session_id, turn_index)
      );
    `);
  },
  peekNextOwmTurnIndex: () => 1,
}));

import { appendOwmLedgerEvent, listOwmLedgerEvents } from "./owm-ledger-store.js";
import { renderAndLedgerToolResult } from "./render-and-ledger-tool-result.js";
import {
  auditHostToolInvocation,
  refuseHostToolPayload,
} from "./audit-host-tool-invocation.js";
import { listOwmToolPointerHints } from "./list-owm-tool-pointer-hints.js";
import { syncOwmTodosFromForeignList } from "./sync-owm-todos-from-foreign-list.js";
import { ensureOwmP3Schema } from "./owm-store.js";

const SESSION = "00000000-0000-4000-8000-000000000088";

describe("renderAndLedgerToolResult", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_ledger_events");
  });

  it("returns pointer path with ledger id", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "read_path",
      buildDigest: (b) => ({ ok: true, path: b.path }),
    });
    const out = renderAndLedgerToolResult({
      toolName: "read_path",
      fullText: JSON.stringify({ ok: true, path: "a.txt", content: "hello" }),
      offloadMode: "pointer",
      registry: reg,
      sessionId: SESSION,
      eventType: "void_tool_result",
      adapter: {
        classifyOffload: () => "opaque",
        recallToolName: "memory_get",
        buildDigest: (name, text) => {
          const obj = JSON.parse(text) as Record<string, unknown>;
          return { ok: true, path: obj.path };
        },
      },
    });
    expect(out.offloaded).toBe(true);
    expect(out.ledgerEventId).toBeTruthy();
    expect(out.modelText).toContain("owmLedgerId");
    expect(out.digestSummary).toContain("read_path");
  });
});

describe("auditHostToolInvocation", () => {
  it("denies unknown tools", () => {
    const v = auditHostToolInvocation({
      toolName: "x",
      args: {},
      policy: "standard",
      routeKnown: false,
    });
    expect(v.ok).toBe(false);
    if (v.ok) return;
    const payload = JSON.parse(refuseHostToolPayload(v));
    expect(payload.error).toBe("ecan_refused");
  });

  it("allows known tool and uses projectAuditArgs", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "read_path",
      projectAuditArgs: (_n, args) => ({
        mcpToolName: "read_file",
        arguments: { path: String(args.path ?? "") },
      }),
    });
    const v = auditHostToolInvocation({
      toolName: "read_path",
      args: { path: "ok.txt" },
      policy: "standard",
      routeKnown: true,
      registry: reg,
      argPolicy: { enabled: true },
      toolSurface: {
        classifyOffload: () => "opaque",
        recallToolName: "memory_get",
        argAuditFamily: () => "filesystem",
      },
    });
    expect(v.ok).toBe(true);
  });
});

describe("digest.ok wins for ledger pointer", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_ledger_events");
  });

  it("uses digest.ok false when body.ok is true", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "catalog_probe",
      buildDigest: (b) => ({
        ok: b.granted === true,
        note: b.granted === true ? "GRANT" : "semantic deny",
      }),
      digestSummary: (d) =>
        typeof d.note === "string" ? `catalog_probe: ${d.note}` : undefined,
    });
    const out = renderAndLedgerToolResult({
      toolName: "catalog_probe",
      fullText: JSON.stringify({
        ok: true,
        granted: false,
        tool: "shell_exec",
      }),
      offloadMode: "pointer",
      registry: reg,
      sessionId: SESSION,
      eventType: "tool_result",
      adapter: {
        classifyOffload: () => "stateful",
        recallToolName: "memory_ledger_get",
        buildDigest: (_name, text) => {
          const obj = JSON.parse(text) as Record<string, unknown>;
          return {
            ok: obj.granted === true,
            note: obj.granted === true ? "GRANT" : "semantic deny",
          };
        },
      },
    });
    expect(out.ok).toBeUndefined();
    expect(out.digest?.ok).toBe(false);
    expect(out.digestSummary).toMatch(/semantic deny|DENY|catalog_probe/i);
    const hints = listOwmToolPointerHints(SESSION, {
      limit: 8,
      eventTypes: ["tool_result"],
    });
    expect(hints[0]?.ok).toBe(false);
    expect(hints[0]?.digestSummary).toMatch(/semantic deny|catalog_probe/i);
  });

  it("falls back to body.ok when digest.ok absent", () => {
    const out = renderAndLedgerToolResult({
      toolName: "opaque_tool",
      fullText: JSON.stringify({ ok: false, error: "nope" }),
      offloadMode: "pointer",
      sessionId: SESSION,
      eventType: "tool_result",
      adapter: {
        classifyOffload: () => "opaque",
        recallToolName: "memory_ledger_get",
      },
    });
    const hints = listOwmToolPointerHints(SESSION, {
      limit: 8,
      eventTypes: ["tool_result"],
    });
    expect(hints[0]?.ok).toBe(false);
    expect(out.digest?.ok).not.toBe(true);
  });
});

describe("createToolPointerRing", () => {
  it("write-through list and clear", async () => {
    const { createToolPointerRing } = await import("./tool-pointer-ring.js");
    const ring = createToolPointerRing({ maxPerKey: 2 });
    ring.record("run-a", {
      ledgerEventId: "1",
      turnIndex: 0,
      toolName: "a",
      ok: true,
      digestSummary: "a ok",
    });
    ring.record("run-a", {
      ledgerEventId: "2",
      turnIndex: 1,
      toolName: "b",
      ok: false,
      digestSummary: "b fail",
    });
    ring.record("run-a", {
      ledgerEventId: "3",
      turnIndex: 2,
      toolName: "c",
      ok: true,
      digestSummary: "c ok",
    });
    expect(ring.list("run-a")).toHaveLength(2);
    expect(ring.list("run-a")[0]?.toolName).toBe("b");
    ring.clear("run-a");
    expect(ring.list("run-a")).toHaveLength(0);
  });
});

describe("purgeOwmSession", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_ledger_events");
    mem.exec("DELETE FROM owm_todos");
    mem.exec("DELETE FROM owm_checkpoints");
  });

  it("clears session rows", async () => {
    const { purgeOwmSession } = await import("./purge-owm-session.js");
    appendOwmLedgerEvent({
      sessionId: SESSION,
      turnIndex: 0,
      eventType: "tool_result",
      payload: { toolName: "x", ok: true, body: "{}" },
    });
    const r = purgeOwmSession(SESSION);
    expect(r.ledger).toBeGreaterThanOrEqual(1);
    expect(listOwmLedgerEvents(SESSION, 10)).toHaveLength(0);
  });
});

describe("listOwmToolPointerHints", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_ledger_events");
  });

  it("derives hints from ledger payloads", () => {
    appendOwmLedgerEvent({
      sessionId: SESSION,
      turnIndex: 0,
      eventType: "void_tool_result",
      payload: {
        toolName: "explore_fixture",
        ok: true,
        body: '{"ok":true}',
        digestSummary: "explore_fixture dir src",
      },
    });
    const hints = listOwmToolPointerHints(SESSION, { limit: 8 });
    expect(hints).toHaveLength(1);
    expect(hints[0]?.toolName).toBe("explore_fixture");
    expect(hints[0]?.digestSummary).toContain("explore_fixture");
    expect(listOwmLedgerEvents(SESSION, 10).length).toBeGreaterThan(0);
  });
});

describe("syncOwmTodosFromForeignList", () => {
  beforeEach(() => {
    ensureOwmP3Schema();
    mem.exec("DELETE FROM owm_todos");
  });

  it("maps foreign ids into OWM", () => {
    const idMap = new Map<string, string>();
    const r1 = syncOwmTodosFromForeignList({
      sessionId: SESSION,
      agentScope: "root",
      items: [
        { id: "a", content: "Do A", status: "pending" },
        { id: "b", content: "Do B", status: "completed" },
      ],
      idMarker: "voidTodoId=",
      mapStatus: (s) => (s === "completed" ? "done" : "pending"),
      assuranceProfile: coerceAssurancePolicy("standard"),
      idMap,
    });
    expect(r1.ok).toBe(true);
    expect(idMap.get("a")).toBeTruthy();
    expect(idMap.get("b")).toBeTruthy();

    const r2 = syncOwmTodosFromForeignList({
      sessionId: SESSION,
      agentScope: "root",
      items: [{ id: "a", content: "Do A", status: "completed" }],
      idMarker: "voidTodoId=",
      mapStatus: (s) => (s === "completed" ? "done" : "pending"),
      assuranceProfile: coerceAssurancePolicy("standard"),
      idMap,
    });
    expect(r2.ok).toBe(true);
  });
});
