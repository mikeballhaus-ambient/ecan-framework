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

export {
  auditSubAgentDelegation,
  type SubAgentDelegationAuditInput,
  type SubAgentDelegationAuditResult,
} from "./sub-agent-delegation-audit.js";

export {
  auditSignedProgramTemplate,
  type SignedCompetenceAuditInput,
  type SignedCompetenceAuditResult,
} from "./signed-competence-audit.js";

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

export {
  renderAndLedgerToolResult,
  type RenderAndLedgerToolResultInput,
  type RenderAndLedgerToolResultOutput,
} from "./render-and-ledger-tool-result.js";

export {
  auditHostToolInvocation,
  refuseHostToolPayload,
  type AuditHostToolInvocationInput,
  type HostToolAuditVerdict,
} from "./audit-host-tool-invocation.js";

export {
  listOwmToolPointerHints,
  type ListOwmToolPointerHintsOptions,
} from "./list-owm-tool-pointer-hints.js";

export {
  syncOwmTodosFromForeignList,
  type ForeignTodoItem,
  type SyncOwmTodosFromForeignListInput,
  type SyncOwmTodosFromForeignListResult,
} from "./sync-owm-todos-from-foreign-list.js";

export {
  createToolPointerRing,
  type ToolPointerRing,
} from "./tool-pointer-ring.js";

export {
  purgeOwmSession,
  type PurgeOwmSessionResult,
} from "./purge-owm-session.js";
