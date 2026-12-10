# Changelog — `@ecan-framework/node`

## Unreleased

## 0.2.0

### Host toolkit

- **`renderAndLedgerToolResult`**: pointer/ledger **`ok`** prefers boolean **`digest.ok`**, else body `ok`.
- **`createToolPointerRing`** — in-memory write-through of digests; **unbounded by default** (omit `maxPerKey`) so digests survive the run.
- **`purgeOwmSession`** — DELETE OWM rows for one session.

Depends on `@ecan-framework/core@^0.2.0`.

### AssurancePolicy-aware audits

- **`auditToolCall` / `isZeroSpawnTopology` / `auditOwmPreCommit`** accept `AssurancePolicy |` legacy profile string; zero-spawn and pre-commit clamps read **policy fields**.
- OWM todo / orchestrator / store commit paths accept policy or string; high-assurance model-hypothesis blocks follow `blockModelHypothesisTodos` / `preCommit`.
- Shared spawn pattern from `@ecan-framework/core` (no duplicated regex drift).
- Aligns with core **`EcanHostSettings`** and config source `"host"`.

### Ports / DI

- **`createOwmStoreApi(getDb)`** — DI-friendly store binding; still calls **`configureEcanSqlite`** for compat.
- MCP tool-arg audit accepts optional **`toolSurface`** (`ToolSurfaceAdapter`) for host tool→family mapping.

### SubAgent + signed competence (host toolkit)

- **`auditSubAgentDelegation`** — full `SubAgentPolicy` gate (brief heuristics, template require/default/allowlist, turn cap, concurrency, todo-title match).
- **`auditSignedProgramTemplate`** — when `requireSignedCompetencies`, verify program-template HMAC (host supplies key + catalog row).

### Host CCP contract (reference hosts)

Hosts own the loop; packages supply audits/stores. Recommended order:

1. **Compile** — assemble `CompetenceProgram` from pack/template catalog.
2. **Pre-exec** — `auditToolCall` / `auditMcpToolArguments` / `auditSubAgentDelegation` / `auditSignedProgramTemplate`.
3. **Execute** — `invokeRegisteredTool(registry, toolName, args, ctx?)` on the host `ToolRegistry` (each `RegisteredTool.invoke` owns in-process, MCP, or spawn). Do not bypass the registry for tools already registered with `invoke`.
4. **Render** — apply `toolResultOffload` digests to model-facing messages.
5. **Pre-commit / commit** — `auditOwmPreCommit` / `commitOwmCheckpoint` (+ todos/ledger).
6. **Manifest / NCP** — emit `PlaneManifest`; optional `recordEcanTurnMetrics` / report.

### Migration

- Requires **`@ecan-framework/core@^0.2.0`**.
- Passing a legacy `"high-assurance"` string still works; prefer resolved policy documents for custom spawn+strict combinations.
- **Consumers:** after npm publish, bump downstream host apps to matching `0.2.0`; vendor-sync hosts refresh from the ECAN source tree after build.
- Prefer **`auditSubAgentDelegation`** over calling brief-only audits when enforcing full SubAgentPolicy.

## 0.2.1

- **`mutateOwmTodos`**: persist `add[].agentScope` into `agent_scope` (default `companion`).
- **`listOwmTodos(sessionId, agentScope?)`**: optional filter by agent scope; rows expose `agentScope`.
- Depends on `@ecan-framework/core@^0.2.1` (monorepo tag; folded into npm `0.2.0`).

## 0.1.0

- Initial extract from Big Brain API: OWM SQLite stores, turn metrics, LLM judge store, P4/MCP arg audits, catalog signing, delegation brief audit.
- Injectable SQLite via `configureEcanSqlite`.
