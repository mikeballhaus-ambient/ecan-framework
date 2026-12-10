import {
  OwmCheckpointSchema,
  resolveOwmAgentScope,
  type OwmCheckpoint,
} from "@ecan-framework/core";
import { ecanDb } from "./sqlite.js";
import { ensureOwmSchema } from "./owm-store.js";

export function listOwmCheckpoints(
  sessionId: string,
  limit = 50,
  agentScope?: string,
): OwmCheckpoint[] {
  ensureOwmSchema();
  const db = ecanDb();
  const scope = agentScope != null && agentScope !== "" ? resolveOwmAgentScope(agentScope) : null;
  const rows = scope
    ? (db
        .prepare(
          `SELECT checkpoint_json FROM owm_checkpoints
           WHERE session_id = ? AND agent_scope = ?
           ORDER BY turn_index DESC
           LIMIT ?`,
        )
        .all(sessionId, scope, limit) as { checkpoint_json: string }[])
    : (db
        .prepare(
          `SELECT checkpoint_json FROM owm_checkpoints
           WHERE session_id = ?
           ORDER BY turn_index DESC
           LIMIT ?`,
        )
        .all(sessionId, limit) as { checkpoint_json: string }[]);

  const out: OwmCheckpoint[] = [];
  for (const row of rows) {
    try {
      const parsed = OwmCheckpointSchema.parse(JSON.parse(row.checkpoint_json));
      if (scope && resolveOwmAgentScope(parsed.agentScope) !== scope) continue;
      out.push(parsed);
    } catch {
      /* skip corrupt row */
    }
  }
  return out.reverse();
}

export function getOwmCheckpointByTurn(
  sessionId: string,
  turnIndex: number,
  agentScope?: string,
): OwmCheckpoint | null {
  ensureOwmSchema();
  const db = ecanDb();
  const scope = resolveOwmAgentScope(agentScope);
  const row = db
    .prepare(
      `SELECT checkpoint_json FROM owm_checkpoints
       WHERE session_id = ? AND agent_scope = ? AND turn_index = ?`,
    )
    .get(sessionId, scope, turnIndex) as { checkpoint_json: string } | undefined;
  if (!row) return null;
  try {
    return OwmCheckpointSchema.parse(JSON.parse(row.checkpoint_json));
  } catch {
    return null;
  }
}