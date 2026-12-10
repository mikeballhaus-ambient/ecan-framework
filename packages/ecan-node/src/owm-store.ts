import { randomUUID } from "node:crypto";
import type {
  AssurancePolicy,
  CompetenceProgramSummary,
  EcanPlaneId,
  OwmCheckpoint,
  OwmCommitSummary,
  OwmProvenance,
} from "@ecan-framework/core";
import { episodicProjectionMode, resolveOwmAgentScope } from "@ecan-framework/core";
import { ecanDb } from "./sqlite.js";
import { auditOwmPreCommit } from "./owm-commit-audit.js";
import {
  appendOwmLedgerEvent,
  countOwmLedgerEventsForTurn,
  listOwmLedgerEventsForTurn,
} from "./owm-ledger-store.js";
import { countOwmTodos, listOwmTodos, listOpenTodoIds } from "./owm-todo-store.js";

let p3SchemaEnsured = false;
let agentScopeColumnsEnsured = false;

function ensureOwmAgentScopeColumns(): void {
  if (agentScopeColumnsEnsured) return;
  const db = ecanDb();
  try {
    db.exec(
      `ALTER TABLE owm_checkpoints ADD COLUMN agent_scope TEXT NOT NULL DEFAULT 'companion'`,
    );
  } catch {
    /* column exists */
  }
  try {
    db.exec(
      `ALTER TABLE owm_ledger_events ADD COLUMN agent_scope TEXT NOT NULL DEFAULT 'companion'`,
    );
  } catch {
    /* column exists */
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_owm_cp_session_scope
      ON owm_checkpoints (session_id, agent_scope, turn_index);
    CREATE INDEX IF NOT EXISTS idx_owm_ledger_session_scope
      ON owm_ledger_events (session_id, agent_scope, turn_index);
  `);
  agentScopeColumnsEnsured = true;
}

export function ensureOwmSchema(): void {
  const db = ecanDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS owm_checkpoints (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      agent_scope TEXT NOT NULL DEFAULT 'companion',
      turn_index INTEGER NOT NULL,
      checkpoint_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_owm_session ON owm_checkpoints (session_id, turn_index);
  `);
}

export function ensureOwmP3Schema(): void {
  ensureOwmSchema();
  if (p3SchemaEnsured) return;
  const db = ecanDb();
  db.exec(`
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
    CREATE INDEX IF NOT EXISTS idx_owm_todos_session ON owm_todos (session_id, position);

    CREATE TABLE IF NOT EXISTS owm_ledger_events (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      agent_scope TEXT NOT NULL DEFAULT 'companion',
      turn_index INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_owm_ledger_session ON owm_ledger_events (session_id, turn_index);
  `);
  p3SchemaEnsured = true;
  ensureOwmAgentScopeColumns();
}

export function peekNextOwmTurnIndex(
  sessionId: string,
  agentScope?: string,
): number {
  ensureOwmSchema();
  const scope = resolveOwmAgentScope(agentScope);
  const db = ecanDb();
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(turn_index), -1) AS max_idx FROM owm_checkpoints
       WHERE session_id = ? AND agent_scope = ?`,
    )
    .get(sessionId, scope) as { max_idx: number };
  return row.max_idx + 1;
}

function deriveProvenanceByField(input: {
  compiler?: "orchestrator" | "p0";
}): NonNullable<OwmCheckpoint["provenanceByField"]> {
  const programProv: OwmProvenance =
    input.compiler === "p0" ? "model_hypothesis" : "orchestrator";
  return {
    lastUserMessage: "user",
    ragDatasetIds: "orchestrator",
    toolNamesUsed: "tool",
    competenceProgram: programProv,
  };
}

export type OwmCommitResult = {
  checkpoint?: OwmCheckpoint;
  summary: OwmCommitSummary;
};

export function commitOwmCheckpoint(input: {
  sessionId: string;
  agentScope?: string;
  lastUserMessage: string;
  ragDatasetIds: string[];
  toolNamesUsed: string[];
  planesActive: EcanPlaneId[];
  competenceProgram?: CompetenceProgramSummary;
  compiler?: "orchestrator" | "p0";
  assuranceProfile?: AssurancePolicy | string;
  episodicSnapshot?: string;
  episodicSnapshotProvenance?: OwmProvenance;
  episodicInBand?: boolean;
  assistantPublicText?: string;
}): OwmCommitResult {
  ensureOwmP3Schema();
  const agentScope = resolveOwmAgentScope(input.agentScope);
  const turnIndex = peekNextOwmTurnIndex(input.sessionId, agentScope);
  const openTodoIds = listOpenTodoIds(input.sessionId, agentScope);
  const completedTodoIds = listOwmTodosDoneIds(input.sessionId, agentScope);
  const turnLedger = listOwmLedgerEventsForTurn(
    input.sessionId,
    turnIndex,
    agentScope,
  );
  const neuralMemoryPointers = turnLedger
    .filter((e) => e.eventType === "tool_execution")
    .map((e) => {
      try {
        const p = JSON.parse(e.payloadJson) as {
          toolName?: string;
          preview?: string;
          ok?: boolean;
        };
        if (!p.toolName) return null;
        return {
          ledgerEventId: e.id,
          toolName: p.toolName,
          preview: p.preview ?? "",
          ok: p.ok !== false,
        };
      } catch {
        return null;
      }
    })
    .filter((x): x is NonNullable<typeof x> => x != null);
  const provenanceByField = deriveProvenanceByField({
    compiler: input.compiler,
  });
  const checkpoint: OwmCheckpoint = {
    sessionId: input.sessionId,
    agentScope,
    turnIndex,
    // Projection-fed fields: no evidence head-clip (DB safety only at multi-MB if added later).
    lastUserMessage: input.lastUserMessage,
    ragDatasetIds: input.ragDatasetIds,
    toolNamesUsed: input.toolNamesUsed,
    planesActive: input.planesActive,
    competenceProgram: input.competenceProgram,
    provenance: provenanceByField.competenceProgram ?? "orchestrator",
    provenanceByField,
    openTodoIds: openTodoIds.length ? openTodoIds : undefined,
    completedTodoIds: completedTodoIds.length ? completedTodoIds : undefined,
    episodicSnapshot: input.episodicSnapshot?.trim() || undefined,
    episodicInBand: input.episodicInBand,
    assistantPublicText: input.assistantPublicText?.trim()
      ? input.assistantPublicText.trim()
      : undefined,
    neuralMemoryPointers: neuralMemoryPointers.length
      ? neuralMemoryPointers
      : undefined,
    createdAt: new Date().toISOString(),
  };
  if (checkpoint.episodicSnapshot && input.episodicSnapshotProvenance) {
    checkpoint.provenanceByField = {
      ...checkpoint.provenanceByField,
      episodicSnapshot: input.episodicSnapshotProvenance,
    };
  }
  const profile = input.assuranceProfile ?? "standard";
  const epProv = checkpoint.provenanceByField?.episodicSnapshot;
  const episodicProjection = checkpoint.episodicSnapshot
    ? episodicProjectionMode(
        profile,
        epProv,
        checkpoint.episodicInBand,
      )
    : undefined;

  const preCommit = auditOwmPreCommit(checkpoint, profile);
  const todoCount = countOwmTodos(input.sessionId);

  if (!preCommit.ok) {
    appendOwmLedgerEvent({
      sessionId: input.sessionId,
      agentScope,
      turnIndex,
      eventType: "commit_blocked",
      payload: { reason: preCommit.reason },
    });
    return {
      summary: {
        committed: false,
        turnIndex,
        blockReason: preCommit.reason,
        todoCount,
        ledgerEventsThisTurn: countOwmLedgerEventsForTurn(
          input.sessionId,
          turnIndex,
          agentScope,
        ),
        openTodoIds: openTodoIds.length ? openTodoIds : undefined,
        episodicProjection,
      },
    };
  }

  const db = ecanDb();
  db.prepare(
    `INSERT INTO owm_checkpoints (id, session_id, agent_scope, turn_index, checkpoint_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    input.sessionId,
    agentScope,
    turnIndex,
    JSON.stringify(checkpoint),
    checkpoint.createdAt,
  );

  appendOwmLedgerEvent({
    sessionId: input.sessionId,
    agentScope,
    turnIndex,
    eventType: "checkpoint_commit",
    payload: {
      planesActive: input.planesActive,
      toolCount: input.toolNamesUsed.length,
      openTodoCount: openTodoIds.length,
      hasEpisodicSnapshot: Boolean(checkpoint.episodicSnapshot),
    },
  });
  if (checkpoint.episodicSnapshot) {
    appendOwmLedgerEvent({
      sessionId: input.sessionId,
      agentScope,
      turnIndex,
      eventType: "episodic_snapshot",
      payload: {
        provenance: input.episodicSnapshotProvenance ?? "orchestrator",
        chars: checkpoint.episodicSnapshot.length,
      },
    });
  }

  const ledgerEventsThisTurn = countOwmLedgerEventsForTurn(
    input.sessionId,
    turnIndex,
    agentScope,
  );

  return {
    checkpoint,
    summary: {
      committed: true,
      turnIndex,
      todoCount,
      ledgerEventsThisTurn,
      openTodoIds: openTodoIds.length ? openTodoIds : undefined,
      episodicSnapshotStored: Boolean(checkpoint.episodicSnapshot),
      episodicSnapshotText: checkpoint.episodicSnapshot,
      episodicInBand: input.episodicInBand,
      episodicProjection,
    },
  };
}

export function listOwmTodosDoneIds(
  sessionId: string,
  agentScope?: string,
): string[] {
  return listOwmTodos(sessionId, agentScope)
    .filter((t) => t.status === "done")
    .map((t) => t.id);
}