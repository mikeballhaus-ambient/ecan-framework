import { randomUUID } from "node:crypto";
import {
  OwmLedgerEventSchema,
  resolveOwmAgentScope,
  type OwmLedgerEvent,
} from "@ecan-framework/core";
import { ecanDb } from "./sqlite.js";
import { ensureOwmP3Schema } from "./owm-store.js";

function rowToEvent(row: {
  id: string;
  session_id: string;
  agent_scope?: string;
  turn_index: number;
  event_type: string;
  payload_json: string;
  created_at: string;
}): OwmLedgerEvent {
  return OwmLedgerEventSchema.parse({
    id: row.id,
    sessionId: row.session_id,
    agentScope: row.agent_scope ?? undefined,
    turnIndex: row.turn_index,
    eventType: row.event_type,
    payloadJson: row.payload_json,
    createdAt: row.created_at,
  });
}

export function appendOwmLedgerEvent(input: {
  sessionId: string;
  agentScope?: string;
  turnIndex: number;
  eventType: string;
  payload?: Record<string, unknown>;
}): OwmLedgerEvent {
  ensureOwmP3Schema();
  const agentScope = resolveOwmAgentScope(input.agentScope);
  const createdAt = new Date().toISOString();
  const row = {
    id: randomUUID(),
    sessionId: input.sessionId,
    agentScope,
    turnIndex: input.turnIndex,
    eventType: input.eventType,
    payloadJson: JSON.stringify(input.payload ?? {}),
    createdAt,
  };
  const db = ecanDb();
  db.prepare(
    `INSERT INTO owm_ledger_events
     (id, session_id, agent_scope, turn_index, event_type, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    row.id,
    row.sessionId,
    agentScope,
    row.turnIndex,
    row.eventType,
    row.payloadJson,
    row.createdAt,
  );
  return OwmLedgerEventSchema.parse(row);
}

export function listOwmLedgerEvents(
  sessionId: string,
  limit = 100,
  agentScope?: string,
): OwmLedgerEvent[] {
  ensureOwmP3Schema();
  const db = ecanDb();
  const scope = agentScope != null && agentScope !== "" ? resolveOwmAgentScope(agentScope) : null;
  const rows = scope
    ? (db
        .prepare(
          `SELECT id, session_id, agent_scope, turn_index, event_type, payload_json, created_at
           FROM owm_ledger_events
           WHERE session_id = ? AND agent_scope = ?
           ORDER BY created_at DESC
           LIMIT ?`,
        )
        .all(sessionId, scope, limit) as Parameters<typeof rowToEvent>[0][])
    : (db
        .prepare(
          `SELECT id, session_id, agent_scope, turn_index, event_type, payload_json, created_at
           FROM owm_ledger_events
           WHERE session_id = ?
           ORDER BY created_at DESC
           LIMIT ?`,
        )
        .all(sessionId, limit) as Parameters<typeof rowToEvent>[0][]);

  const out: OwmLedgerEvent[] = [];
  for (const r of rows) {
    try {
      out.push(rowToEvent(r));
    } catch {
      /* skip corrupt */
    }
  }
  return out.reverse();
}

export function countOwmLedgerEventsForTurn(
  sessionId: string,
  turnIndex: number,
  agentScope?: string,
): number {
  ensureOwmP3Schema();
  const db = ecanDb();
  const scope = resolveOwmAgentScope(agentScope);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS n FROM owm_ledger_events
       WHERE session_id = ? AND agent_scope = ? AND turn_index = ?`,
    )
    .get(sessionId, scope, turnIndex) as { n: number };
  return row.n;
}

export function getOwmLedgerEventById(
  sessionId: string,
  eventId: string,
  agentScope?: string,
): OwmLedgerEvent | null {
  ensureOwmP3Schema();
  const db = ecanDb();
  const row = db
    .prepare(
      `SELECT id, session_id, agent_scope, turn_index, event_type, payload_json, created_at
       FROM owm_ledger_events
       WHERE session_id = ? AND id = ?`,
    )
    .get(sessionId, eventId) as Parameters<typeof rowToEvent>[0] | undefined;
  if (!row) return null;
  if (agentScope != null && agentScope !== "") {
    const want = resolveOwmAgentScope(agentScope);
    const got = resolveOwmAgentScope(row.agent_scope);
    if (got !== want) return null;
  }
  try {
    return rowToEvent(row);
  } catch {
    return null;
  }
}

export function listOwmLedgerEventsForTurn(
  sessionId: string,
  turnIndex: number,
  agentScope?: string,
): OwmLedgerEvent[] {
  ensureOwmP3Schema();
  const db = ecanDb();
  const scope = resolveOwmAgentScope(agentScope);
  const rows = db
    .prepare(
      `SELECT id, session_id, agent_scope, turn_index, event_type, payload_json, created_at
       FROM owm_ledger_events
       WHERE session_id = ? AND agent_scope = ? AND turn_index = ?
       ORDER BY created_at ASC`,
    )
    .all(sessionId, scope, turnIndex) as Parameters<typeof rowToEvent>[0][];

  return rows.map((r) => rowToEvent(r));
}