/**
 * @ecan-framework/node — Node/SQLite adapters for ECAN (OWM stores, audits, signing).
 * Host must call {@link configureEcanSqlite} before store APIs.
 */

export {
  configureEcanSqlite,
  ecanDb,
  isEcanSqliteConfigured,
} from "./sqlite.js";

export {
  auditToolCall,
  auditRagDatasetIds,
  isZeroSpawnTopology,
  type ToolAuditResult,
  type AssuranceInput,
} from "./p4-tool-audit.js";

export { createOwmStoreApi } from "./owm-store-factory.js";

export {
  auditMcpToolArguments,
  type McpToolArgAuditInput,
  type McpToolArgAuditResult,
  type McpToolArgAuditOptions,
} from "./mcp-tool-arg-audit.js";

export { auditOwmPreCommit, type OwmCommitAuditResult } from "./owm-commit-audit.js";

export {
  auditDelegationTaskBrief,
  type BriefAuditResult,
} from "./delegation-brief-audit.js";

export * from "./competence-catalog-signing.js";

export {
  ensureOwmSchema,
  ensureOwmP3Schema,
  peekNextOwmTurnIndex,
  commitOwmCheckpoint,
} from "./owm-store.js";

export {
  appendOwmLedgerEvent,
  countOwmLedgerEventsForTurn,
  listOwmLedgerEvents,
  listOwmLedgerEventsForTurn,
} from "./owm-ledger-store.js";

export {
  listOwmTodos,
  mutateOwmTodos,
  countOwmTodos,
  listOpenTodoIds,
  todosTouchedOnTurn,
} from "./owm-todo-store.js";

export {
  orchestratorTodosFromUserMessage,
  normalizeOrchestratorTodoTitle,
} from "./owm-todo-orchestrator.js";

export {
  listOwmCheckpoints,
  getOwmCheckpointByTurn,
} from "./owm-read.js";

export {
  recordOwmRollupIfNew,
  listOwmRollups,
} from "./owm-rollup-store.js";

export { buildOwmTurnTrace } from "./owm-turn-trace.js";

export {
  ensureEcanTurnMetricsSchema,
  recordEcanTurnMetrics,
  listEcanTurnMetrics,
  summarizeNcpE,
} from "./turn-metrics-store.js";

export {
  ensureLlmJudgeSchema,
  recordLlmJudgeReview,
  getLatestLlmJudgeForSession,
  summarizeLlmJudgeReviews,
  listLlmJudgeReviews,
} from "./llm-judge-store.js";

export { getOwmLedgerEventById } from "./owm-ledger-store.js";
