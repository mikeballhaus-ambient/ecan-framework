# `@ecan-framework/node`

Node.js adapters for ECAN: SQLite OWM stores, turn metrics, tool/MCP argument audits, competence-catalog signing.

Depends on `@ecan-framework/core` + `better-sqlite3`. Host apps call `configureEcanSqlite(getDb)` after opening the database (or `createOwmStoreApi(getDb)` for a DI-friendly binding).

**Release train `0.2.x`:** depends on matching `@ecan-framework/core` semver. P4 / OWM audits accept `AssurancePolicy` documents; **`auditSubAgentDelegation`** + **`auditSignedProgramTemplate`** for host spawn/catalog gates. Hosts run CCP stages (compile → pre-exec → **execute via `invokeRegisteredTool` on the host `ToolRegistry`** → render → commit → NCP); see CHANGELOG host CCP contract. OWM projection helpers live in core — **[`../ecan-core/docs/owm-projection.md`](../ecan-core/docs/owm-projection.md)**.

**Tool registration (harness + MCP):** **[`docs/tool-registration.md`](./docs/tool-registration.md)** — same `ToolRegistry` through execute (`invokeRegisteredTool`) and render (`renderAndLedgerToolResult`). Core patterns: **[`@ecan-framework/core` tool registry](../ecan-core/docs/tool-registry.md)**.

## Host toolkit (after register)

- **`renderAndLedgerToolResult`** — registry digests → model pointer; **`digest.ok`** (when set) wins over body `ok` for ledger/pointer success.
- **`listOwmToolPointerHints`** — rehydrate Neural-memory pointer rows from SQLite.
- **`createToolPointerRing`** — optional process write-through cache of the same hint shape.
- **`purgeOwmSession(sessionId)`** — clear OWM checkpoints/todos/ledger/rollups for a session.
- **`auditHostToolInvocation`** — pre-exec argument audit.
- **Session todos:** **`syncOwmTodosFromForeignList`** mirrors a **host-owned** checklist into `owm_todos`; **`mutateOwmTodos`** / **`listOwmTodos`** are the low-level OWM store API (see below).

Hosts still own: SQLite bind (`configureEcanSqlite`), tool catalog registration, agent loop, product steering copy, **host todo source of truth**, and Neural projection lines built from that SoT (not raw OWM UUIDs).

### Host checklist vs OWM todos

Reference hosts should treat the **agent checklist** and **OWM persistence** as two layers:

1. **Host SoT** — whatever the host todo tool mutates (stable ids the model and UI use).
2. **OWM mirror** — `syncOwmTodosFromForeignList` after each mutating todo tool call so `commitOwmCheckpoint` open/done ids stay aligned.

**`mutateOwmTodos`** is always the SQLite write path into OWM, but many hosts **do not** call it from the model loop: the model uses the host todo tool, then the host syncs. Direct **`mutateOwmTodos`** is for orchestrator seeding (`orchestratorTodosFromUserMessage`), OWM-native MCP todo tools, mirror internals, tests, and admin bridges.

Full contract (idMarker, idMap, projection, void example): **[`docs/host-session-todos.md`](./docs/host-session-todos.md)**.

**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**Homepage / DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

## License

Copyright © 2026 Michael Ballhaus, Ambient Technology Group.

This **software** package is licensed under the [Apache License 2.0](./LICENSE) (see also [`NOTICE`](./NOTICE)).

The ECAN **framework specification** is separately licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — see [`../../design/ecan/LICENSE.md`](../../design/ecan/LICENSE.md).
