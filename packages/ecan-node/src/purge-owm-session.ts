import { ecanDb } from "./sqlite.js";

export type PurgeOwmSessionResult = {
  checkpoints: number;
  todos: number;
  ledger: number;
  rollups: number;
};

/** Delete OWM rows for one session (checkpoints, todos, ledger, rollups). */
export function purgeOwmSession(sessionId: string): PurgeOwmSessionResult {
  if (!sessionId) {
    return { checkpoints: 0, todos: 0, ledger: 0, rollups: 0 };
  }
  const db = ecanDb();
  const checkpoints = db
    .prepare(`DELETE FROM owm_checkpoints WHERE session_id = ?`)
    .run(sessionId).changes;
  const todos = db.prepare(`DELETE FROM owm_todos WHERE session_id = ?`).run(sessionId)
    .changes;
  const ledger = db
    .prepare(`DELETE FROM owm_ledger_events WHERE session_id = ?`)
    .run(sessionId).changes;
  let rollups = 0;
  try {
    rollups = db.prepare(`DELETE FROM owm_rollups WHERE session_id = ?`).run(sessionId)
      .changes;
  } catch {
    /* rollups table optional */
  }
  return { checkpoints, todos, ledger, rollups };
}
