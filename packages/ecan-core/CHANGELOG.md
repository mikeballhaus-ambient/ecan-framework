# Changelog — `@ecan-framework/core`

## 0.2.0

### AssurancePolicy (composable)

- New serializable **`AssurancePolicy`** document (`version: 1`) with fields: `zeroSpawn`, `spawnExemptToolPrefixes`, `preCommit`, `requireSignedCompetencies`, `blockModelHypothesisRagCommit` / `Todos`, `episodicDefaultForModelHypothesis`, `cleanTurnAuditRiskBand`.
- Ship presets: **`assurancePresets.baseline | .standard | .highAssurance`** (encode pre-0.2.0 name-branch behavior).
- **`defineAssurancePolicy(base, overrides)`** — inherit a preset, override fields (e.g. high-assurance + `zeroSpawn: false`).
- **`resolveAssurancePolicy` / `coerceAssurancePolicy` / `assurancePolicyFromProfileId`** — prefer full document; expand deprecated `assuranceProfile` string shorthand to a preset.
- Shared **`SpawnPolicy`** + `DEFAULT_SPAWN_TOOL_PATTERN` (includes `delegate_task`); behavior from policy fields, not `profile === "…"`.
- Lab settings: optional `assurancePolicy`; `assuranceProfile` remains as deprecated expand-to-preset (**minor** compat).
- Projection / chat indicators accept policy or legacy string; claims should report **resolved id + material flags** (do not claim stock high-assurance if spawn was overridden).

### Ports / DI

- **`ToolSurfaceAdapter`** + `defaultToolSurfaceAdapter` / `defaultClassifyToolResultOffload` — host-injectable offload classify, recall tool name, optional arg-audit family.
- **`createEcanRuntime({ assurance, tools })`** — per-session context object.
- `classifyToolResultOffload` delegates to the default adapter (hosts inject via runtime).

### Migration

- Prefer `assurancePolicy` documents in lab settings; keep string `assuranceProfile` until hosts migrate.
- Custom strict+spawn: `defineAssurancePolicy(assurancePresets.highAssurance, { id: "…", zeroSpawn: false })`.
- **Consumers:** bump Big Brain and THE-LAB to `@ecan-framework/core@^0.2.0` (and matching `node`) after publish; lab consumers using a vendor sync path (e.g. `_null-void_`) refresh via their sync script after this release is built.

## 0.1.0

- Initial extract from Big Brain: Zod schemas, OWM projection, tool digests/pointers, NCP judge helpers, chat indicator math.
- Vendor-neutral competence id helper (`suggestCompetenceId`); product `bb.*` wrappers stay in host apps.
