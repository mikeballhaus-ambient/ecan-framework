import { z } from "zod";
import { SubAgentPolicySchema } from "./sub-agent-policy.js";
import { McpToolArgPolicySchema } from "./mcp-tool-arg-policy.js";
import { AssurancePolicySchema } from "./assurance-policy.js";

export const EcanAssuranceProfileSchema = z.enum([
  "baseline",
  "standard",
  "high-assurance",
]);
export type EcanAssuranceProfile = z.infer<typeof EcanAssuranceProfileSchema>;

/** NCP benchmark arms (§7.3); enabled by host app benchmark mode. */
export const NcpBenchArmSchema = z.enum(["a", "b", "c", "ecan"]);
export type NcpBenchArm = z.infer<typeof NcpBenchArmSchema>;

/** Host-configured tool-result offload mode. */
export const EcanToolResultOffloadModeSchema = z.enum([
  "inline",
  "pointer",
  "hybrid",
]);
export type EcanToolResultOffloadMode = z.infer<
  typeof EcanToolResultOffloadModeSchema
>;

/** Vendor-neutral program template competence id (e.g. `acme.program.foo.v1`). */
export const ProgramTemplateCompetenceIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_-]*\.program\./)
  .min(8)
  .max(64);

/**
 * Persisted host operator overrides (`EcanHostSettings`), e.g. app KV / settings DB.
 * Hosts may also seed from bootstrap JSON; shape is app-agnostic (no product-specific keys).
 */
export const EcanHostSettingsSchema = z.object({
  /** Signed program template competence id applied when high-assurance clamps turns. */
  assuranceProgramTemplateId: ProgramTemplateCompetenceIdSchema.optional(),
  ecanReference: z.boolean().optional(),
  compactCompiler: z.boolean().optional(),
  /**
   * @deprecated Prefer {@link assurancePolicy} object. Still expands to a shipped preset.
   */
  assuranceProfile: EcanAssuranceProfileSchema.optional(),
  /** Full assurance policy object (composition / overrides). Wins over assuranceProfile. */
  assurancePolicy: AssurancePolicySchema.optional(),
  ncpBenchmarkMode: z.boolean().optional(),
  /** When benchmark mode is on, optionally apply this arm to every chat request from the UI. */
  defaultNcpBenchArm: NcpBenchArmSchema.nullish(),
  chatApplyDefaultBenchArm: z.boolean().optional(),
  /** Write ECAN vs baseline LLM request JSON under DATA_DIR (no API restart). */
  chatPromptDebug: z.boolean().optional(),
  /** MCP tool-result offload: inline | pointer | hybrid (default hybrid when ECAN on). */
  toolResultOffload: EcanToolResultOffloadModeSchema.optional(),
  subAgentPolicy: SubAgentPolicySchema.optional(),
  /** P4 MCP tool argument policy (paths, fetch URLs, SQLite tables) — host store + seed JSON. */
  mcpToolArgPolicy: McpToolArgPolicySchema.optional(),
});
export type EcanHostSettings = z.infer<typeof EcanHostSettingsSchema>;

/** Provenance for merged effective config: deployment env vs persisted host settings. */
export const EcanConfigSourceSchema = z.enum(["env", "host"]);
export type EcanConfigSource = z.infer<typeof EcanConfigSourceSchema>;

export const EcanEffectiveConfigSchema = z.object({
  /** When true, persisted host settings participate in the effective config merge. */
  hostSettingsEnabled: z.boolean(),
  ecanReference: z.boolean(),
  compactCompiler: z.boolean(),
  /** Legacy preset id when the resolved policy matches a shipped preset; else policy.id. */
  assuranceProfile: z.string().min(1),
  /** Resolved policy object (always present after host resolve). */
  assurancePolicy: AssurancePolicySchema,
  ncpBenchmarkMode: z.boolean(),
  defaultNcpBenchArm: NcpBenchArmSchema.nullish(),
  chatApplyDefaultBenchArm: z.boolean(),
  chatPromptDebug: z.boolean(),
  toolResultOffload: EcanToolResultOffloadModeSchema,
  sources: z.object({
    ecanReference: EcanConfigSourceSchema,
    compactCompiler: EcanConfigSourceSchema,
    assuranceProfile: EcanConfigSourceSchema,
    ncpBenchmarkMode: EcanConfigSourceSchema,
    chatPromptDebug: EcanConfigSourceSchema,
    toolResultOffload: EcanConfigSourceSchema,
  }),
});
export type EcanEffectiveConfig = z.infer<typeof EcanEffectiveConfigSchema>;

export const EcanPlaneIdSchema = z.enum(["P0", "P1", "P2", "P3", "P4"]);
export type EcanPlaneId = z.infer<typeof EcanPlaneIdSchema>;

export const EcanP4AuditSummarySchema = z.object({
  /** Resolved policy id (preset name or host fork id). */
  assuranceProfile: z.string().min(1),
  zeroSpawn: z.boolean().optional(),
  toolCallsAllowed: z.number().int().nonnegative(),
  toolCallsBlocked: z.number().int().nonnegative(),
  spawnPrimitivesBlocked: z.boolean().optional(),
});
export type EcanP4AuditSummary = z.infer<typeof EcanP4AuditSummarySchema>;

export const CompetenceIntentSchema = z.enum([
  "answer",
  "how_to",
  "tool_task",
  "clarify",
]);
export type CompetenceIntent = z.infer<typeof CompetenceIntentSchema>;

export const CompetenceProgramRetrieveSchema = z.object({
  enabled: z.boolean(),
  datasetIds: z.array(z.string().uuid()),
  queries: z.array(z.string()).max(8),
  k: z.number().int().positive().max(50),
  focusDatasetIds: z.array(z.string().uuid()).optional(),
});

export const CompetenceProgramToolsSchema = z.object({
  enabled: z.boolean(),
  mcpServerIds: z.array(z.string().uuid()),
});

export const CompetenceProgramMemorySchema = z.object({
  sessionId: z.string().uuid().optional(),
  readKeys: z.array(z.string()).max(16),
  writeKeys: z.array(z.string()).max(16),
});

export const CompetenceProgramSchema = z.object({
  version: z.literal(1),
  intent: CompetenceIntentSchema,
  retrieve: CompetenceProgramRetrieveSchema,
  tools: CompetenceProgramToolsSchema,
  memory: CompetenceProgramMemorySchema,
  compiler: z.enum(["orchestrator", "p0"]),
});
export type CompetenceProgram = z.infer<typeof CompetenceProgramSchema>;

export const CompetenceProgramSummarySchema = z.object({
  intent: CompetenceIntentSchema,
  compiler: z.enum(["orchestrator", "p0"]),
  retrieveEnabled: z.boolean(),
  toolServerCount: z.number().int().nonnegative(),
});
export type CompetenceProgramSummary = z.infer<
  typeof CompetenceProgramSummarySchema
>;

/** Full program snapshot on plane manifest (offload inspector). */
export const CompetenceProgramDetailSchema = z.object({
  intent: CompetenceIntentSchema,
  compiler: z.enum(["orchestrator", "p0"]),
  retrieve: CompetenceProgramRetrieveSchema,
  tools: CompetenceProgramToolsSchema,
  memory: CompetenceProgramMemorySchema,
});
export type CompetenceProgramDetail = z.infer<
  typeof CompetenceProgramDetailSchema
>;

export const OwmProvenanceSchema = z.enum([
  "user",
  "orchestrator",
  "tool",
  "model_hypothesis",
]);
export type OwmProvenance = z.infer<typeof OwmProvenanceSchema>;

export const OwmTodoStatusSchema = z.enum([
  "pending",
  "in_progress",
  "done",
  "cancelled",
]);
export type OwmTodoStatus = z.infer<typeof OwmTodoStatusSchema>;

export const OwmTodoSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  turnIndexCreated: z.number().int().nonnegative(),
  turnIndexUpdated: z.number().int().nonnegative(),
  position: z.number().int().nonnegative(),
  title: z.string(),
  status: OwmTodoStatusSchema,
  detail: z.string().optional(),
  /** Host agent scope id (e.g. nested delegate `root.child1`); omitted uses default companion scope. */
  agentScope: z.string().min(1).max(128).optional(),
  provenance: OwmProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type OwmTodo = z.infer<typeof OwmTodoSchema>;

export const OwmLedgerEventSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  /** Host agent partition within sessionId (default companion). */
  agentScope: z.string().min(1).max(128).optional(),
  turnIndex: z.number().int().nonnegative(),
  eventType: z.string(),
  payloadJson: z.string(),
  createdAt: z.string().datetime(),
});
export type OwmLedgerEvent = z.infer<typeof OwmLedgerEventSchema>;

export const OwmCommitSummarySchema = z.object({
  committed: z.boolean(),
  turnIndex: z.number().int().nonnegative().optional(),
  blockReason: z.string().optional(),
  todoCount: z.number().int().nonnegative(),
  ledgerEventsThisTurn: z.number().int().nonnegative(),
  openTodoIds: z.array(z.string().uuid()).optional(),
  episodicSnapshotStored: z.boolean().optional(),
  /** Stored OWM episodic payload (engineer UI). */
  episodicSnapshotText: z.string().max(6000).optional(),
  /** True when parsed from turn-memory markers; false = full assistant fallback. */
  episodicInBand: z.boolean().optional(),
  episodicProjection: z.enum(["trusted", "tentative", "withheld"]).optional(),
});
export type OwmCommitSummary = z.infer<typeof OwmCommitSummarySchema>;

/** When LLM-as-judge may run after a turn (off | medium | high audit band). */
export const EcanLlmJudgeMinRiskSchema = z.enum(["off", "medium", "high"]);
export type EcanLlmJudgeMinRisk = z.infer<typeof EcanLlmJudgeMinRiskSchema>;

export const OwmTodoMutateSchema = z.object({
  add: z
    .array(
      z.object({
        title: z.string().min(1).max(500),
        detail: z.string().max(2000).optional(),
        /** Persist into owm_todos.agent_scope (default companion). */
        agentScope: z.string().min(1).max(128).optional(),
      }),
    )
    .optional(),
  updates: z
    .array(
      z.object({
        id: z.string().uuid(),
        status: OwmTodoStatusSchema,
      }),
    )
    .optional(),
  /** Cancel every pending/in_progress todo for the tab (host resolves ids). */
  cancelAllOpen: z.boolean().optional(),
  provenance: OwmProvenanceSchema.default("orchestrator"),
});
export type OwmTodoMutate = z.infer<typeof OwmTodoMutateSchema>;

export const OwmLedgerAppendSchema = z.object({
  eventType: z.string().min(1).max(64),
  payload: z.record(z.unknown()).optional(),
  turnIndex: z.number().int().nonnegative().optional(),
});
export type OwmLedgerAppend = z.infer<typeof OwmLedgerAppendSchema>;

export const NcpETurnSummarySchema = z.object({
  estimatedPromptTokens: z.number().int().nonnegative(),
  estimatedOutputTokens: z.number().int().nonnegative().optional(),
  forwardPasses: z.number().int().positive(),
  /** Token × pass proxy when wall energy is unavailable. */
  energyProxy: z.number().nonnegative(),
});
export type NcpETurnSummary = z.infer<typeof NcpETurnSummarySchema>;

/** Gross vs variable-slice NCP-E accounting (shared system+tools floor). */
export const NcpESlicesSchema = z.object({
  sharedFloorPromptTokens: z.number().int().nonnegative(),
  variableSliceActualTokens: z.number().int().nonnegative(),
  variableSliceBaselineTokens: z.number().int().nonnegative(),
  /** 1 − T_ECAN / T_baseline; null when baseline missing or zero. */
  grossEpsilon: z.number().min(0).max(1).nullable(),
  /** Same on (T − floor); null when variable baseline is zero. */
  variableSliceEpsilon: z.number().min(0).max(1).nullable(),
});
export type NcpESlices = z.infer<typeof NcpESlicesSchema>;

export const PlaneManifestSchema = z.object({
  framework: z.literal("ECAN"),
  specVersion: z.string(),
  turnId: z.string().uuid(),
  sessionId: z.string().uuid().optional(),
  planesActive: z.array(EcanPlaneIdSchema),
  ccpPhases: z.array(z.string()),
  p4: EcanP4AuditSummarySchema,
  competenceProgram: CompetenceProgramSummarySchema.optional(),
  competenceProgramDetail: CompetenceProgramDetailSchema.optional(),
  owmCommit: OwmCommitSummarySchema.optional(),
  p3ViaMcp: z.boolean().optional(),
  estimatedPromptTokens: z.number().int().nonnegative().optional(),
  ragHitCount: z.number().int().nonnegative().optional(),
  toolRoundCount: z.number().int().nonnegative().optional(),
  ncpE: NcpETurnSummarySchema.optional(),
  ncpESlices: NcpESlicesSchema.optional(),
  ncpBenchArm: NcpBenchArmSchema.optional(),
  promptMessageCount: z.number().int().positive().optional(),
  promptProjection: z.enum(["owm", "full_history"]).optional(),
  /** Full-history prompt token estimate for same turn (NCP counterfactual). */
  counterfactualPromptTokens: z.number().int().nonnegative().optional(),
  /** Latest completed LLM judge review for this session (prior turn; async). */
  llmJudgePriorTurn: z
    .object({
      turnIndex: z.number().int().nonnegative(),
      verdict: z.enum(["allow", "deny", "human_review"]),
      grounded: z.enum(["yes", "no", "unclear"]),
      rationale: z.string().max(500),
    })
    .optional(),
});
export type PlaneManifest = z.infer<typeof PlaneManifestSchema>;

export const OwmFieldKeySchema = z.enum([
  "lastUserMessage",
  "ragDatasetIds",
  "toolNamesUsed",
  "competenceProgram",
]);
export type OwmFieldKey = z.infer<typeof OwmFieldKeySchema>;

export const OwmCheckpointSchema = z.object({
  sessionId: z.string().uuid(),
  /** Host agent partition within sessionId (default companion). */
  agentScope: z.string().min(1).max(128).optional(),
  turnIndex: z.number().int().nonnegative(),
  lastUserMessage: z.string(),
  ragDatasetIds: z.array(z.string().uuid()),
  toolNamesUsed: z.array(z.string()),
  planesActive: z.array(EcanPlaneIdSchema),
  competenceProgram: CompetenceProgramSummarySchema.optional(),
  provenance: OwmProvenanceSchema.default("orchestrator"),
  provenanceByField: z
    .object({
      lastUserMessage: OwmProvenanceSchema,
      ragDatasetIds: OwmProvenanceSchema,
      toolNamesUsed: OwmProvenanceSchema,
      competenceProgram: OwmProvenanceSchema,
      episodicSnapshot: OwmProvenanceSchema,
    })
    .partial()
    .optional(),
  openTodoIds: z.array(z.string().uuid()).optional(),
  completedTodoIds: z.array(z.string().uuid()).optional(),
  /** Agent commit-phase bullets replayed on later turns (OWM projection). */
  episodicSnapshot: z.string().max(6000).optional(),
  episodicInBand: z.boolean().optional(),
  /** User-visible assistant reply this turn (baseline for projection efficiency). */
  assistantPublicText: z.string().max(6000).optional(),
  /** Offloaded tool bodies this turn (ledger ids for recall). */
  neuralMemoryPointers: z
    .array(
      z.object({
        ledgerEventId: z.string().uuid(),
        toolName: z.string(),
        preview: z.string().max(400),
        ok: z.boolean(),
      }),
    )
    .max(24)
    .optional(),
  createdAt: z.string().datetime(),
});
export type OwmCheckpoint = z.infer<typeof OwmCheckpointSchema>;

export const McpCompetenceCatalogEntrySchema = z.object({
  kind: z.literal("mcp_server"),
  mcpServerId: z.string().uuid(),
  name: z.string(),
  competenceId: z.string(),
  signature: z.string().min(16),
});
export type McpCompetenceCatalogEntry = z.infer<
  typeof McpCompetenceCatalogEntrySchema
>;

export const DatasetCompetenceCatalogEntrySchema = z.object({
  kind: z.literal("dataset"),
  datasetId: z.string().uuid(),
  name: z.string(),
  competenceId: z.string(),
  signature: z.string().min(16),
});
export type DatasetCompetenceCatalogEntry = z.infer<
  typeof DatasetCompetenceCatalogEntrySchema
>;

export const CompetenceProgramTemplateSchema = z.object({
  version: z.literal(1),
  intent: CompetenceIntentSchema,
  retrieve: z.object({
    enabled: z.boolean(),
    maxK: z.number().int().positive().max(50),
    maxDatasetCount: z.number().int().nonnegative(),
  }),
  tools: z.object({
    enabled: z.boolean(),
    maxMcpServerCount: z.number().int().nonnegative(),
    allowedMcpServerIds: z.array(z.string().uuid()).optional(),
  }),
  memory: z
    .object({
      allowedReadKeys: z.array(z.string()).max(16).optional(),
      allowedWriteKeys: z.array(z.string()).max(16).optional(),
    })
    .optional(),
  compiler: z.enum(["orchestrator", "p0"]).optional(),
});
export type CompetenceProgramTemplate = z.infer<
  typeof CompetenceProgramTemplateSchema
>;

export const ProgramTemplateCatalogEntrySchema = z.object({
  kind: z.literal("program_template"),
  competenceId: z.string(),
  name: z.string(),
  template: CompetenceProgramTemplateSchema,
  signature: z.string().min(16),
});
export type ProgramTemplateCatalogEntry = z.infer<
  typeof ProgramTemplateCatalogEntrySchema
>;

/** Body for host console create/update of catalog program templates. */
export const ProgramTemplateUpsertBodySchema = z.object({
  /** Omitted on create → server/UI derives from `name`. */
  competenceId: ProgramTemplateCompetenceIdSchema.optional(),
  name: z.string().min(1).max(80),
  template: CompetenceProgramTemplateSchema,
});
export type ProgramTemplateUpsertBody = z.infer<
  typeof ProgramTemplateUpsertBodySchema
>;

/** Host console: sign an MCP server row for high-assurance tool allowlists. */
export const McpCatalogUpsertBodySchema = z.object({
  competenceId: z.string().min(8).max(64).optional(),
  name: z.string().min(1).max(80),
  mcpServerId: z.string().uuid(),
});
export type McpCatalogUpsertBody = z.infer<typeof McpCatalogUpsertBodySchema>;

export const McpCatalogPatchBodySchema = z.object({
  name: z.string().min(1).max(80),
});
export type McpCatalogPatchBody = z.infer<typeof McpCatalogPatchBodySchema>;

/** Host console: sign a dataset row for high-assurance retrieve allowlists. */
export const DatasetCatalogUpsertBodySchema = z.object({
  competenceId: z.string().min(8).max(64).optional(),
  name: z.string().min(1).max(80),
  datasetId: z.string().uuid(),
});
export type DatasetCatalogUpsertBody = z.infer<typeof DatasetCatalogUpsertBodySchema>;

export const DatasetCatalogPatchBodySchema = z.object({
  name: z.string().min(1).max(80),
});
export type DatasetCatalogPatchBody = z.infer<typeof DatasetCatalogPatchBodySchema>;

export const EcanCompetenceCatalogEntrySchema = z.discriminatedUnion("kind", [
  McpCompetenceCatalogEntrySchema,
  DatasetCompetenceCatalogEntrySchema,
  ProgramTemplateCatalogEntrySchema,
]);
export type EcanCompetenceCatalogEntry = z.infer<
  typeof EcanCompetenceCatalogEntrySchema
>;

export const EcanCompetenceCatalogSchema = z.object({
  version: z.literal(2),
  entries: z.array(EcanCompetenceCatalogEntrySchema),
});
export type EcanCompetenceCatalog = z.infer<typeof EcanCompetenceCatalogSchema>;

/** @deprecated Use EcanCompetenceCatalog — v1 MCP-only shape for eval imports. */
export const McpCompetenceCatalogSchema = z.object({
  version: z.literal(1),
  entries: z.array(
    McpCompetenceCatalogEntrySchema.omit({ kind: true }).extend({
      mcpServerId: z.string().uuid(),
      name: z.string(),
      competenceId: z.string(),
      signature: z.string().min(16),
    }),
  ),
});
export type McpCompetenceCatalog = z.infer<typeof McpCompetenceCatalogSchema>;