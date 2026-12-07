import { randomUUID } from "node:crypto";
import {
  OwmTodoMutateSchema,
  OwmTodoSchema,
  coerceAssurancePolicy,
  type AssurancePolicy,
  type OwmProvenance,
  type OwmTodo,
  type OwmTodoMutate,
} from "@ecan-framework/core";
import { ecanDb } from "./sqlite.js";
import { appendOwmLedgerEvent } from "./owm-ledger-store.js";
import { ensureOwmP3Schema, peekNextOwmTurnIndex } from "./owm-store.js";

export type OwmTodoMutateResult =
  | { ok: true; todos: OwmTodo[]; addedIds: string[]; updatedIds: string[] }
  | { ok: false; reason: string; missingIds?: string[] };

function auditTodoProvenance(
  provenance: OwmProvenance,
  policyOrProfile: AssurancePolicy | string,
): OwmTodoMutateResult | { ok: true } {
  const policy = coerceAssurancePolicy(policyOrProfile);
  if (policy.blockModelHypothesisTodos && provenance === "model_hypothesis") {
    return {
      ok: false,
      reason:
        "High-assurance mode blocks unverified todo changes. Use tools or the session orchestrator.",
    };
  }
  return { ok: true };
}

function rowToTodo(row: {
  id: string;
  session_id: string;
  turn_index_created: number;
  turn_index_updated: number;
  position: number;
  title: string;
  status: string;
  detail: string | null;
  provenance: string;
  created_at: string;
  updated_at: string;
}): OwmTodo {
  return OwmTodoSchema.parse({
    id: row.id,
    sessionId: row.session_id,
    turnIndexCreated: row.turn_index_created,
    turnIndexUpdated: row.turn_index_updated,
    position: row.position,
    title: row.title,
    status: row.status,
    detail: row.detail ?? undefined,
    provenance: row.provenance,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export function listOwmTodos(sessionId: string): OwmTodo[] {
  ensureOwmP3Schema();
  const db = ecanDb();
  const rows = db
    .prepare(
      `SELECT id, session_id, turn_index_created, turn_index_updated, position,
              title, status, detail, provenance, created_at, updated_at
       FROM owm_todos
       WHERE session_id = ?
       ORDER BY position ASC, created_at ASC`,
    )
    .all(sessionId) as Parameters<typeof rowToTodo>[0][];

  return rows.map(rowToTodo);
}

export function countOwmTodos(sessionId: string): number {
  ensureOwmP3Schema();
  const db = ecanDb();
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM owm_todos WHERE session_id = ?`)
    .get(sessionId) as { n: number };
  return row.n;
}

export function listOpenTodoIds(sessionId: string): string[] {
  return listOwmTodos(sessionId)
    .filter((t) => t.status === "pending" || t.status === "in_progress")
    .map((t) => t.id);
}

export function mutateOwmTodos(input: {
  sessionId: string;
  body: OwmTodoMutate;
  assuranceProfile?: AssurancePolicy | string;
  turnIndex?: number;
}): OwmTodoMutateResult {
  const parsed = OwmTodoMutateSchema.safeParse(input.body);
  if (!parsed.success) {
    return { ok: false, reason: "Invalid todo mutate payload" };
  }
  const profile = input.assuranceProfile ?? "standard";
  const provenance = parsed.data.provenance;
  const provAudit = auditTodoProvenance(provenance, profile);
  if (!provAudit.ok) return provAudit;

  ensureOwmP3Schema();
  const turnIndex =
    input.turnIndex ?? Math.max(0, peekNextOwmTurnIndex(input.sessionId) - 1);
  const db = ecanDb();
  const now = new Date().toISOString();
  const addedIds: string[] = [];
  const updatedIds: string[] = [];

  const maxPosRow = db
    .prepare(
      `SELECT COALESCE(MAX(position), -1) AS max_pos FROM owm_todos WHERE session_id = ?`,
    )
    .get(input.sessionId) as { max_pos: number };
  let nextPos = maxPosRow.max_pos + 1;

  const addList = parsed.data.add ?? [];
  let updateList = [...(parsed.data.updates ?? [])];
  if (parsed.data.cancelAllOpen) {
    const openIds = listOpenTodoIds(input.sessionId);
    const touched = new Set(updateList.map((u) => u.id));
    for (const id of openIds) {
      if (!touched.has(id)) {
        updateList.push({ id, status: "cancelled" });
      }
    }
  }
  if (addList.length === 0 && updateList.length === 0) {
    return { ok: true, todos: listOwmTodos(input.sessionId), addedIds, updatedIds };
  }

  // Fail closed: unknown update ids must not soft-succeed (model often
  // hallucinates truncated/wrong UUIDs after pointer-only tool results).
  const existingIds = new Set(listOwmTodos(input.sessionId).map((t) => t.id));
  const missingIds = [
    ...new Set(
      updateList
        .map((u) => u.id)
        .filter((id) => typeof id === "string" && !existingIds.has(id)),
    ),
  ];
  if (missingIds.length > 0) {
    return {
      ok: false,
      reason: `Todo id(s) not found: ${missingIds.join(", ")}. Run todo_list (or use digest.todos ids) and pass exact UUID ids.`,
      missingIds,
    };
  }

  const insert = db.prepare(
    `INSERT INTO owm_todos
     (id, session_id, agent_scope, turn_index_created, turn_index_updated, position,
      title, status, detail, provenance, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
  );
  const update = db.prepare(
    `UPDATE owm_todos
     SET status = ?, turn_index_updated = ?, updated_at = ?, provenance = ?
     WHERE id = ? AND session_id = ?`,
  );

  const tx = db.transaction(() => {
    for (const item of addList) {
      const id = randomUUID();
      insert.run(
        id,
        input.sessionId,
        "companion",
        turnIndex,
        turnIndex,
        nextPos++,
        item.title.slice(0, 500),
        item.detail?.slice(0, 2000) ?? null,
        provenance,
        now,
        now,
      );
      addedIds.push(id);
    }
    for (const item of updateList) {
      const res = update.run(
        item.status,
        turnIndex,
        now,
        provenance,
        item.id,
        input.sessionId,
      );
      if (res.changes > 0) updatedIds.push(item.id);
    }
  });
  tx();

  appendOwmLedgerEvent({
    sessionId: input.sessionId,
    turnIndex,
    eventType: "todo_mutate",
    payload: {
      provenance,
      addedIds,
      updatedIds,
    },
  });

  return {
    ok: true,
    todos: listOwmTodos(input.sessionId),
    addedIds,
    updatedIds,
  };
}

export function todosTouchedOnTurn(
  sessionId: string,
  turnIndex: number,
): { created: OwmTodo[]; updated: OwmTodo[] } {
  const todos = listOwmTodos(sessionId);
  return {
    created: todos.filter((t) => t.turnIndexCreated === turnIndex),
    updated: todos.filter(
      (t) =>
        t.turnIndexUpdated === turnIndex && t.turnIndexCreated !== turnIndex,
    ),
  };
}