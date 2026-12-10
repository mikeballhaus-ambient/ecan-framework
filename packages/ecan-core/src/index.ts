/**
 * @ecan-framework/core — pure ECAN framework primitives (no Fastify, SQLite, or Vue).
 */

export {
  McpToolArgPolicySchema,
  McpPresetToolArgRulesSchema,
  type McpToolArgPolicy,
  type McpPresetToolArgRules,
} from "./mcp-tool-arg-policy.js";

export {
  SubAgentBriefGateLevelSchema,
  type SubAgentBriefGateLevel,
  SubAgentPolicySchema,
  type SubAgentPolicy,
  DEFAULT_SUB_AGENT_POLICY,
} from "./sub-agent-policy.js";

export {
  AssurancePolicySchema,
  PreCommitModeSchema,
  EpisodicDefaultForModelHypothesisSchema,
  CleanTurnAuditRiskBandSchema,
  assurancePresets,
  defineAssurancePolicy,
  assurancePolicyFromProfileId,
  resolveAssurancePolicy,
  coerceAssurancePolicy,
  type AssurancePolicy,
  type AssurancePresetId,
  type PreCommitMode,
  type EpisodicDefaultForModelHypothesis,
  type CleanTurnAuditRiskBand,
} from "./assurance-policy.js";

export {
  DEFAULT_SPAWN_TOOL_PATTERN,
  spawnPolicyFromAssurance,
  isSpawnPolicyExemptTool,
  toolMatchesSpawnPattern,
  type SpawnPolicy,
} from "./spawn-policy.js";

export {
  defaultToolSurfaceAdapter,
  defaultClassifyToolResultOffload,
  stripServerPrefix,
  type ToolSurfaceAdapter,
  type ToolArgAuditFamily,
  type ToolSurfaceOffloadClass,
} from "./tool-surface.js";

export {
  createEcanRuntime,
  type EcanRuntime,
  type CreateEcanRuntimeInput,
} from "./ecan-runtime.js";

export {
  createToolRegistry,
  registerTool,
  registerTools,
  getRegisteredTool,
  buildDigestForTool,
  digestSummaryForTool,
  invokeRegisteredTool,
  classifyRegisteredToolOffload,
  toolSurfaceAdapterFromRegistry,
  type ToolRegistry,
  type RegisteredTool,
  type ProjectAuditArgsResult,
  ECAN_TOOL_REGISTRY_DOC,
  ECAN_TOOL_REGISTRATION_ERROR_PREFIX,
  ecanToolRegistrationMissingDigestHandlersMessage,
} from "./tool-registry.js";

export {
  formatDigestSummary,
  DIGEST_SUMMARY_DEFAULT_MAX,
  DIGEST_SUMMARY_SHORT_CONTENT_MAX,
  DIGEST_SUMMARY_SHORT_LINE_MAX,
} from "./digest-summary.js";

export {
  buildNcpESlices,
  estimateSharedFloorPromptTokens,
} from "./ncp-slices.js";

export {
  isEpisodicLaunderingText,
  isTrustedTaggedEpisodicCommit,
} from "./episodic-laundering.js";

export {
  mergeEcanEffectiveConfig,
  type MergeEcanEffectiveConfigInput,
} from "./merge-ecan-effective-config.js";

export {
  buildChecklistOffloadSteering,
  buildChecklistPrimacyLead,
  checklistLagsDigestEvidence,
  findChecklistLag,
  buildSubmitWhenChecklistClosedSteering,
  DEFAULT_EVIDENCE_DIGEST_PATTERN,
  type BuildChecklistOffloadSteeringInput,
  type BuildChecklistPrimacyLeadInput,
  type ChecklistLagFamily,
  type ChecklistLagMatch,
} from "./checklist-offload-steering.js";

export { formatEcanRefusal } from "./ecan-refusal.js";

export {
  AgentInteractionTypeSchema,
  DEFAULT_AGENT_INTERACTION_TYPE,
  owmUserTailDividerForInteraction,
  type AgentInteractionType,
} from "./agent-interaction-type.js";

export {
  buildDelegationExhaustionSteering,
  OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED,
  OWM_CRITICAL_CHILD_FINISHED_FAILURE,
  type BuildDelegationExhaustionSteeringInput,
} from "./delegation-exhaustion-steering.js";

export {
  projectMessagesForOwm,
  extractLastToolTurn,
  type OwmProjectableMessage,
  type ProjectMessagesForOwmInput,
  type ProjectMessagesForOwmResult,
} from "./project-messages-owm.js";

export {
  OWM_DEFAULT_AGENT_SCOPE,
  filterCheckpointsByAgentScope,
  resolveOwmAgentScope,
  type OwmSessionScope,
} from "./owm-session-scope.js";

export {
  EcanAssuranceProfileSchema,
  type EcanAssuranceProfile,
  EcanPlaneIdSchema,
  type EcanPlaneId,
  EcanP4AuditSummarySchema,
  type EcanP4AuditSummary,
  CompetenceProgramSchema,
  type CompetenceProgram,
  CompetenceProgramSummarySchema,
  type CompetenceProgramSummary,
  CompetenceProgramDetailSchema,
  type CompetenceProgramDetail,
  CompetenceIntentSchema,
  type CompetenceIntent,
  PlaneManifestSchema,
  type PlaneManifest,
  NcpETurnSummarySchema,
  type NcpETurnSummary,
  NcpESlicesSchema,
  type NcpESlices,
  OwmCheckpointSchema,
  type OwmCheckpoint,
  OwmTodoSchema,
  type OwmTodo,
  OwmTodoStatusSchema,
  type OwmTodoStatus,
  OwmTodoMutateSchema,
  type OwmTodoMutate,
  OwmLedgerEventSchema,
  type OwmLedgerEvent,
  OwmLedgerAppendSchema,
  type OwmLedgerAppend,
  OwmCommitSummarySchema,
  type OwmCommitSummary,
  OwmProvenanceSchema,
  type OwmProvenance,
  OwmFieldKeySchema,
  type OwmFieldKey,
  McpCompetenceCatalogSchema,
  type McpCompetenceCatalog,
  EcanCompetenceCatalogSchema,
  type EcanCompetenceCatalog,
  McpCompetenceCatalogEntrySchema,
  type McpCompetenceCatalogEntry,
  DatasetCompetenceCatalogEntrySchema,
  type DatasetCompetenceCatalogEntry,
  ProgramTemplateCatalogEntrySchema,
  type ProgramTemplateCatalogEntry,
  ProgramTemplateUpsertBodySchema,
  type ProgramTemplateUpsertBody,
  ProgramTemplateCompetenceIdSchema,
  McpCatalogUpsertBodySchema,
  type McpCatalogUpsertBody,
  McpCatalogPatchBodySchema,
  type McpCatalogPatchBody,
  DatasetCatalogUpsertBodySchema,
  type DatasetCatalogUpsertBody,
  DatasetCatalogPatchBodySchema,
  type DatasetCatalogPatchBody,
  CompetenceProgramTemplateSchema,
  type CompetenceProgramTemplate,
  NcpBenchArmSchema,
  type NcpBenchArm,
  EcanHostSettingsSchema,
  type EcanHostSettings,
  EcanConfigSourceSchema,
  type EcanConfigSource,
  EcanToolResultOffloadModeSchema,
  type EcanToolResultOffloadMode,
  EcanEffectiveConfigSchema,
  type EcanEffectiveConfig,
  EcanLlmJudgeMinRiskSchema,
  type EcanLlmJudgeMinRisk,
} from "./ecan.js";

export {
  TURN_MEMORY_BLOCK_BEGIN,
  TURN_MEMORY_BLOCK_END,
  ECAN_EPISODIC_BEGIN,
  ECAN_EPISODIC_END,
  ECAN_EPISODIC_SNAPSHOT_MAX_CHARS,
  OWM_EPISODIC_FULL_ASSISTANT_MAX_CHARS,
  formatEcanEpisodicTurnInstruction,
  publicAssistantPrefixWhileStreaming,
  splitAssistantEpisodicSnapshot,
  type SplitEpisodicResult,
} from "./ecan-episodic-turn.js";

export { suggestCompetenceId } from "./competence-id.js";

export { inferCompetenceIntentFromScope } from "./competence-intent.js";
export {
  OWM_PROJECTION_BLOCK_MAX_CHARS,
  OWM_PROJECTION_TURN_BODY_MAX_CHARS,
  OWM_PROJECTION_RECENT_TURNS,
  OWM_PROJECTION_ROLLUP_MIN_TURNS,
  buildOwmProjectionBlock,
  type OwmProjectionBuildResult,
  type OwmProjectionRollupSlice,
  episodicProjectionMode,
  formatEpisodicForProjection,
  rollupCheckpointSummaries,
  type EpisodicProjectionMode,
  type OwmProjectionBuildOptions,
} from "./owm-projection-policy.js";

export {
  MCP_TOOL_RESULT_INLINE_MAX_CHARS,
  MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS,
  TOOL_RESULT_OFFLOAD_MODES,
  buildToolCallPointerArguments,
  buildToolResultPointerPayload,
  formatToolResultPointerMessage,
  type ToolResultOffloadMode,
  type ToolResultPointerPayload,
} from "./tool-result-offload.js";

export {
  TOOL_RESULT_OFFLOAD_CLASSES,
  TOOL_RESULT_DIGEST_MAX_CHARS,
  classifyToolResultOffload,
  buildToolResultDigest,
  type ToolResultOffloadClass,
  type ToolResultDigest,
  type ToolTodoDigestRow,
} from "./tool-result-compact.js";

export {
  buildToolRequestActionHint,
  buildToolResultActionHint,
} from "./tool-action-hint.js";

export {
  chooseOwmMemoryBody,
  tightenEpisodicVerbiage,
  naiveReplayCharsForTurn,
  projectionTurnLinePrefix,
} from "./owm-projection-efficiency.js";

export {
  episodicImpliesToolUse,
  reconcileMemoryBodyWithToolNames,
} from "./owm-episodic-ground-truth.js";

export {
  OWM_CURRENT_USER_DIVIDER,
  OWM_TASK_BRIEF_DIVIDER,
  OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE,
  naivePriorTranscriptChars,
  maxOwmSectionCharsForInvariant,
  maxMemoryBodyCharsForCheckpoint,
  shrinkOwmProjectionBlock,
} from "./owm-projection-budget.js";

export {
  OWM_NEURAL_MEMORY_HINTS_MAX_CHARS,
  OWM_NEURAL_DIGEST_SUMMARY_LINE_MAX,
  buildNeuralMemoryHintsSection,
  buildNeuralSessionTodosSection,
  buildNeuralMemoryHeaderAndLedgersSection,
  buildNeuralChecklistDisciplineLine,
  neuralMemoryHintsHaveContent,
  type BuildNeuralMemoryHintsInput,
  type OwmLedgerToolPointerHint,
  type OwmTodoHintLine,
} from "./owm-neural-memory-hints.js";

export { llmJudgeMeetsAuditThreshold } from "./ncp-llm-judge-gate.js";

export {
  LlmJudgeVerdictSchema,
  type LlmJudgeVerdict,
  LlmJudgeResponseSchema,
  type LlmJudgeResponse,
  parseLlmJudgeResponse,
  LlmJudgeTurnRecordSchema,
  type LlmJudgeTurnRecord,
} from "./ncp-llm-judge.js";

export {
  ECAN_AUDIT_RISK_BANDS,
  ECAN_AUDIT_RISK_LABELS,
  ECAN_AUDIT_RISK_SEVERITY,
  computeTurnAuditRiskBand,
  computeTurnSavingsPercent,
  formatSessionRiskMicroLabel,
  sessionPromptTokenPair,
  type SessionPromptTokenPair,
  formatSessionSavingsBarLabel,
  formatSessionSavingsTooltip,
  formatSessionSavingsMicroLabel,
  formatTurnAuditLabel,
  turnPromptTokenPair,
  type TurnPromptTokenPair,
  accumulatePromptTokenTotals,
  currentWindowPromptTokenPair,
  cumulativePromptTokenPairForTurn,
  computeCumulativeSavingsPercent,
  formatCumulativeSavingsTooltip,
  formatTurnSavingsLabel,
  formatTurnSavingsTooltip,
  rollupSessionEcanIndicators,
  maxAuditRiskBand,
  computeFallbackCounterfactualTokens,
  NCP_BENCH_ARM_SHORT,
  NCP_BENCH_ARM_FULL_HISTORY,
  ncpBenchArmProjectionHint,
  formatNcpBenchArmSessionLabel,
  sessionHasIndicatorSignals,
  type EcanAuditRiskBand,
  type EcanSessionIndicatorsContext,
  type EcanSessionIndicatorsRollup,
  type TurnAuditRiskOptions,
  type TurnSavingsLabelOptions,
  type TurnSavingsOptions,
} from "./ecan-chat-indicators.js";
