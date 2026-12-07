# Assurance policy extensibility (audit baseline)

**Status:** design note for `@ecan-framework/core` / `@ecan-framework/node` ≥ 0.2.0  
**Date:** 2026-12-07

## Problem

Assurance behavior was closed over `EcanAssuranceProfile` string literals (`baseline` | `standard` | `high-assurance`). Call sites branched on the **name** (e.g. zero-spawn for `standard`/`high-assurance`), which forced spawn-capable hosts into `baseline` and understated claims.

## Closed surfaces found (pre-0.2.0)

| Area | Location | Pattern |
|------|----------|---------|
| Zero-spawn | `ecan-node/p4-tool-audit.ts` | `isZeroSpawnTopology` by profile name |
| OWM pre-commit | `ecan-node/owm-commit-audit.ts` | baseline skip; high-assurance RAG/episodic |
| Projection | `ecan-core/owm-projection-policy.ts` | mode by profile name |
| Todos | `ecan-node/owm-todo-store.ts` | high-assurance blocks model_hypothesis |
| Risk UI | `ecan-core/ecan-chat-indicators.ts` | band by profile name |
| Tool offload | `ecan-core/tool-result-compact.ts` | Big-Brain tool-name switch |
| Spawn regex | duplicated in p4 + commit audit | drift risk |

## Existing inject seams (kept)

- `configureEcanSqlite(getDb)`
- `McpToolArgPolicy` + `resolveCompetenceId`
- `SubAgentPolicy` + custom brief patterns
- Host allowlist via `auditToolCall(..., routeKnown)`

## Direction (0.2.0+)

1. **`AssurancePolicy` document** — behavior from fields; three presets; `defineAssurancePolicy(base, overrides)`.
2. **Ports** — `ToolSurfaceAdapter`, shared `SpawnPolicy`; optional `EcanRuntime` context.
3. **Legacy** — `assuranceProfile` string expands to a preset; do not claim stock preset ids when material flags are overridden.
4. Spec §6.5.1 / §6.6 updated accordingly.

See package CHANGELOGs and `ecan-framework-specification-v1.2.md`.
