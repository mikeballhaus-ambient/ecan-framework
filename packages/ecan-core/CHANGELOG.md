# Changelog — `@ecan-framework/core`

## Unreleased

## 0.2.0

First **npm** release of the 0.2 train (registry was `0.1.0`). Subsections `0.2.1`–`0.2.3` and **AssurancePolicy** below were monorepo-only tags; all are included in this publish.

### Tool registry

- **`registerTool`**: callable tools (`invoke` set) must register **`buildDigest`** and **`digestSummary`**; throws `ecan_tool_registration_missing_digest_handlers` with link to `docs/tool-registry.md`.
- **Removed `digestSchema` / `ToolDigestSchema`** from `RegisteredTool`; hosts must supply digest handlers. **`formatDigestSummary`** no longer inlines full `contentPreview` (pointer-style fallback only).

### Chat indicators (running window)

- Session rollup + turn chips show the **current context window** (latest turn ECAN vs baseline), not lifetime summed prefills. `accumulatePromptTokenTotals` remains for callers that want the sum. New: `currentWindowPromptTokenPair`.
- **`formatSessionSavingsMicroLabel`** — `Arm {id} (full history|OWM projection) — Token usage ~… · Baseline ~…` when `ncpBenchmarkMode` and an arm are set; metrics-only otherwise. Helpers: `formatNcpBenchArmSessionLabel`, `ncpBenchArmProjectionHint`, `NCP_BENCH_ARM_FULL_HISTORY` (a/c vs b/ecan).
- Per-turn chips may still label **ECAN / Baseline** (host component choice); session rollup micro-label uses the string above.

### OWM projection — agent interaction type

- **`AgentInteractionType`** — `'chat'` (default) vs `'automated'` (pack runners / unattended scopes).
- **`OWM_TASK_BRIEF_DIVIDER`** / **`OWM_CURRENT_USER_DIVIDER`** — label trailing user text as fixed task brief vs live user message.
- **`owmUserTailDividerForInteraction`**, **`maxOwmSectionCharsForInvariant(..., dividerLen)`** — hosts account for divider length in char budgets.

### OWM projection — automated trailing users

- **`projectMessagesForOwm`**: **`afterLastToolTurn`** — appended as a second **user** message after the preserved last tool turn when `agentInteractionType` is `automated` (Session status + next-action nudge). **Ignored for `chat`** even if set.
- **`OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE`** — default closing line after Session status (automated).
- **`buildNeuralSessionTodosSection`** — optional **`titlePrefix`** (e.g. “Session status”) for the post-brief echo block.

### OWM projection — delegation / spawn exhaustion

- **`buildDelegationExhaustionSteering`** — bold `**Critical: …**` copy when spawn budget is exhausted and/or delegate digests show failure / `spawn_budget_exceeded` (injectable patterns; soft steer only).
- **`finalTrailingUser`** — last projected **user** message after `afterLastToolTurn` when present; applies to **both** `chat` and `automated`.
- **`OWM_CRITICAL_SPAWN_BUDGET_EXHAUSTED`**, **`OWM_CRITICAL_CHILD_FINISHED_FAILURE`** — exported steering strings.

### Neural checklist layout

- **`buildOwmProjectionBlock`** — leads with **`buildNeuralChecklistDisciplineLine`** (**CRITICAL: session todos**) when hosts pass `submitToolName` and todos from host SoT; closed-checklist copy steers submit / do-not-re-run-brief.
- **`buildNeuralMemoryHeaderAndLedgersSection`** — split Session todos vs Neural memory digest header; **`buildNeuralSessionTodosSection`** for the todo block alone.

### OWM digests (lifetime retention)

- **`buildNeuralMemoryHintsSection`**: render **all** `ledgerPointers` (no last-8 window); digests are not char-truncated out by default.
- **`shrinkOwmProjectionBlock`**: **never drops** the Neural memory digest section — shrink rollup/turn lines only.
- **`formatDigestSummary`**: short `contentPreview` (≤360 chars) kept whole up to ~420 on the summary line even when callers pass `maxChars: 160`.
- Neural pointer lines use **`OWM_NEURAL_DIGEST_SUMMARY_LINE_MAX` (480)** — no longer re-crush authored digests to 160.
- **`MCP_TOOL_POINTER_ACTION_HINT_MAX_CHARS`**: raised from 120 → short-line max (420) so pointer `actionHint` matches short digest summaries.

### Host helpers

- **`buildNcpESlices` / `estimateSharedFloorPromptTokens`** — NCP ε math for hosts.
- **`isEpisodicLaunderingText` / `isTrustedTaggedEpisodicCommit`** — strict pre-commit hygiene.
- **`mergeEcanEffectiveConfig`** — env ∪ host settings → `EcanEffectiveConfig`.
- **`buildChecklistOffloadSteering` / `buildSubmitWhenChecklistClosedSteering`** — generic OWM checklist glue (injectable patterns).
- **`checklistLagsDigestEvidence`** + checklist-lag path in `buildChecklistOffloadSteering`: when digests show GRANT/call evidence but shopping/grant todos stay open, prefer a close-out nudge over spawn-first steering (injectable shopping/evidence patterns + todo tool name).
- Lag evidence defaults to structured markers (`GRANT "…"`, `: GRANT`) via **`DEFAULT_EVIDENCE_DIGEST_PATTERN`**; optional **`evidenceToolNamePattern`** so scrap/file prose cannot false-trigger.
- **`formatDigestSummary`**: append `digest.note` on directory summaries when present.

### Documentation

- README: **Tool registry (reference hosts)** + **OWM projection (hosts)** — register once, call helpers; digests shape render; app catalog stays host-owned.
- New **[docs/owm-projection.md](docs/owm-projection.md)** — `projectMessagesForOwm`, chat vs automated, delegation exhaustion, NCP micro-labels.

### Consumers

- Bump to `@ecan-framework/core@^0.2.0` (and matching `@ecan-framework/node`).

## 0.2.3

### OWM neural hints

- Raise per-pointer **`digestSummary`** clip from 96 → **160** chars so short file contents (e.g. synthetic tokens) stay usable in projection without an immediate recall hop.

## 0.2.2

### Tool surface

- Default classify marks **`memory_ledger_get`** as **`inline`** so ledger recall is not pointer-offloaded a second time (hosts that rename recall should keep that tool inline too).

## 0.2.1

### Tool surface digests

- **`ToolSurfaceAdapter.buildDigest?`** — host catalog digests; `buildToolResultDigest` / `classifyToolResultOffload` accept optional adapter.
- Pointer payload **`recallTool`** is a string (host override); builders take optional `recallTool`.
- Neural hints: optional **`digestSummary`** on ledger pointers; injectable **`todoToolName`** / **`recallToolName`**.
- OWM todo mutate **`add[].agentScope`**; **`OwmTodo.agentScope`** optional on schema.

### AssurancePolicy (composable)

- New serializable **`AssurancePolicy`** document (`version: 1`) with fields: `zeroSpawn`, `spawnExemptToolPrefixes`, `preCommit`, `requireSignedCompetencies`, `blockModelHypothesisRagCommit` / `Todos`, `episodicDefaultForModelHypothesis`, `cleanTurnAuditRiskBand`.
- Ship presets: **`assurancePresets.baseline | .standard | .highAssurance`** (encode pre-0.2.0 name-branch behavior).
- **`defineAssurancePolicy(base, overrides)`** — inherit a preset, override fields (e.g. high-assurance + `zeroSpawn: false`).
- **`resolveAssurancePolicy` / `coerceAssurancePolicy` / `assurancePolicyFromProfileId`** — prefer full document; expand deprecated `assuranceProfile` string shorthand to a preset.
- Shared **`SpawnPolicy`** + `DEFAULT_SPAWN_TOOL_PATTERN` (includes `delegate_task`); behavior from policy fields, not `profile === "…"`.
- Host settings: optional `assurancePolicy`; `assuranceProfile` remains as deprecated expand-to-preset (**minor** compat).
- Projection / chat indicators accept policy or legacy string; claims should report **resolved id + material flags** (do not claim stock high-assurance if spawn was overridden).

### Host-neutral settings naming

- **`EcanHostSettings`** / **`EcanHostSettingsSchema`** (app-agnostic persisted operator overrides; no reference-application names in package source).
- **`EcanConfigSourceSchema`**: merged config provenance is `"env"` | `"host"`.
- **`EcanEffectiveConfig.hostSettingsEnabled`**.

### Ports / DI

- **`ToolSurfaceAdapter`** + `defaultToolSurfaceAdapter` / `defaultClassifyToolResultOffload` — host-injectable offload classify, recall tool name, optional arg-audit family.
- **`createEcanRuntime({ assurance, tools })`** — per-session context object.
- `classifyToolResultOffload` delegates to the default adapter (hosts inject via runtime).

### Migration

- Prefer `EcanHostSettings` / `assurancePolicy` documents in host settings; keep string `assuranceProfile` until hosts migrate.
- Host KV keys and SQL deny lists are host-app concerns (package does not name storage keys).
- Custom strict+spawn: `defineAssurancePolicy(assurancePresets.highAssurance, { id: "…", zeroSpawn: false })`.
- **Consumers:** after publish, bump downstream host apps to `@ecan-framework/core@^0.2.0` (and matching `node`); vendor-sync hosts refresh after ECAN is built.

## 0.1.0

- Initial extract from Big Brain: Zod schemas, OWM projection, tool digests/pointers, NCP judge helpers, chat indicator math.
- Vendor-neutral competence id helper (`suggestCompetenceId`); product `bb.*` wrappers stay in host apps.
