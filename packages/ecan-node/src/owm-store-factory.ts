import type Database from "better-sqlite3";
import { configureEcanSqlite } from "./sqlite.js";
import {
  commitOwmCheckpoint,
  ensureOwmP3Schema,
  ensureOwmSchema,
  peekNextOwmTurnIndex,
} from "./owm-store.js";
import {
  listOwmTodos,
  mutateOwmTodos,
  countOwmTodos,
  listOpenTodoIds,
} from "./owm-todo-store.js";
import {
  appendOwmLedgerEvent,
  listOwmLedgerEvents,
  listOwmLedgerEventsForTurn,
} from "./owm-ledger-store.js";
import { listOwmCheckpoints, getOwmCheckpointByTurn } from "./owm-read.js";

/**
 * Bind OWM store APIs to a host DB factory (DI-friendly; wraps configureEcanSqlite).
 * Prefer this in tests / multi-tenant hosts instead of relying on ambient process state alone.
 */
export function createOwmStoreApi(getDb: () => Database.Database) {
  configureEcanSqlite(getDb);
  return {
    ensureOwmSchema,
    ensureOwmP3Schema,
    peekNextOwmTurnIndex,
    commitOwmCheckpoint,
    listOwmTodos,
    mutateOwmTodos,
    countOwmTodos,
    listOpenTodoIds,
    appendOwmLedgerEvent,
    listOwmLedgerEvents,
    listOwmLedgerEventsForTurn,
    listOwmCheckpoints,
    getOwmCheckpointByTurn,
  };
}
