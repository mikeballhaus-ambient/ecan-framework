# Changelog — `@ecan-framework/node`

## 0.2.0

### AssurancePolicy-aware audits

- **`auditToolCall` / `isZeroSpawnTopology` / `auditOwmPreCommit`** accept `AssurancePolicy |` legacy profile string; zero-spawn and pre-commit clamps read **policy fields**.
- OWM todo / orchestrator / store commit paths accept policy or string; high-assurance model-hypothesis blocks follow `blockModelHypothesisTodos` / `preCommit`.
- Shared spawn pattern from `@ecan-framework/core` (no duplicated regex drift).

### Ports / DI

- **`createOwmStoreApi(getDb)`** — DI-friendly store binding; still calls **`configureEcanSqlite`** for compat.
- MCP tool-arg audit accepts optional **`toolSurface`** (`ToolSurfaceAdapter`) for host tool→family mapping.

### Migration

- Requires **`@ecan-framework/core@^0.2.0`**.
- Passing a legacy `"high-assurance"` string still works; prefer resolved policy documents for custom spawn+strict combinations.
- **Consumers:** after npm publish, bump Big Brain (WSL) and THE-LAB to matching `0.2.0`; `_null-void_` continues vendor sync from the ECAN source tree for lab work.

## 0.1.0

- Initial extract from Big Brain API: OWM SQLite stores, turn metrics, LLM judge store, P4/MCP arg audits, catalog signing, delegation brief audit.
- Injectable SQLite via `configureEcanSqlite`.
