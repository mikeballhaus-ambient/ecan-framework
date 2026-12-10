# `@ecan-framework/core`

Pure ECAN framework primitives: Zod schemas, OWM projection helpers, tool-result digests/pointers, NCP judge parsing, and chat indicator math.

**Release train `0.2.x`:** composable **`assurancePolicy`** (`assurancePresets`, `defineAssurancePolicy`, `resolveAssurancePolicy`); persisted overrides via **`EcanHostSettings`** / `EcanHostSettingsSchema` (env vs `host` in `EcanEffectiveConfig`). Inject host tool naming via `ToolSurfaceAdapter` / `createEcanRuntime`. OWM **`agentInteractionType`** (`chat` vs `automated`), trailing Session status, delegation exhaustion steering, and NCP session micro-labels — see **[CHANGELOG](./CHANGELOG.md)** and **[docs/owm-projection.md](docs/owm-projection.md)**. Prefer a full `assurancePolicy` document; `assuranceProfile` string remains deprecated expand-to-preset.

## Tool registry (reference hosts)

ECAN packages do **not** execute tools inside `EcanRuntime`. Reference hosts own the agent loop and register **every** callable tool — owned harness tools, MCP-native names, and other foreign surfaces — in a **`ToolRegistry`** (`createToolRegistry`, `registerTool` / `registerTools`).

Each **`RegisteredTool`** combines:

- **`invoke(args, ctx)`** — host delegate that actually runs the tool (e.g. in-process dispatch, stdio MCP client, spawn). This is the only supported execution entry for registered tools.
- **`buildDigest` / `digestSummary`** — **required whenever `invoke` is set.** Hosts shape tool JSON into digests and one-line summaries (including MCP/foreign tools). `registerTool` throws if either is missing (`ecan_tool_registration_missing_digest_handlers`).
- Optional **`classifyOffload`**, **`projectAuditArgs`** — offload class and P4/MCP argument audit.

Full contract + **patterns** (host-internal vs MCP per-tool registration): **[docs/tool-registry.md](docs/tool-registry.md)**.  
Node CCP execute/render with the same registry: **[@ecan-framework/node — tool registration](../ecan-node/docs/tool-registration.md)**.

At **execute** time the host calls **`invokeRegisteredTool(registry, toolName, args, ctx?)`** for **every** callable name — harness and MCP. Do not maintain a parallel “if foreign/MCP then call out-of-band” branch when that tool is already on the registry with an `invoke` handler. Do not add host preflights that duplicate **`registerTool`** digest validation.

At **audit/render** time pass the **same** registry into `toolSurfaceAdapterFromRegistry`, `@ecan-framework/node` audits (`auditHostToolInvocation`, `auditToolCall`, …), and `renderAndLedgerToolResult` so digests, offload class, and arg projection stay consistent with execution.

**Invoke** returns the host tool’s full body. **Render** (`renderAndLedgerToolResult` in node) shapes model-facing output via registry digests (`digestSummary` / pointer). When `digest.ok` is a boolean, it is authoritative for pointer/ledger success.

**Compact-not-truncate digests:** `formatDigestSummary` and Neural pointer lines must not head-clip evidence (`digestSummary`, todo titles, `actionHint`). Host/registry overrides via `RegisteredTool.digestSummary`.

## OWM projection (hosts)

Full host guide: **[docs/owm-projection.md](docs/owm-projection.md)**.

Hosts build session state and call core formatters — do **not** put product tool playbooks in core:

- `buildOwmProjectionBlock({ neuralMemoryHints })` — CRITICAL checklist line + todos + **all** ledger pointer digests for the run (`digestSummary` per offload). Pass the full pointer list — digests must not be a sliding window.
- **`buildNeuralMemoryHintsSection`** / **`buildNeuralSessionTodosSection`** — Session todos lines. Supply `todos` from the **host checklist SoT** (same ids as the host todo tool), and set **`todoToolName`** / **`recallToolName`**. Do not feed `listOwmTodos()` UUIDs when the agent uses a foreign mirror; see `@ecan-framework/node` **[`docs/host-session-todos.md`](../ecan-node/docs/host-session-todos.md)**.
- **`projectMessagesForOwm`** — collapse transcript; **`checklistLead`** ordered before other steering + Neural block; see chat vs automated below.
- `buildChecklistOffloadSteering` / `buildSubmitWhenChecklistClosedSteering` / `checklistLagsDigestEvidence` — generic checklist glue (injectable patterns); lag path prefers close-out only on structured GRANT digests (not scrap prose)
- **`buildDelegationExhaustionSteering`** + **`finalTrailingUser`** — soft spawn/child exhaustion nudge as the last projected user message
- `shrinkOwmProjectionBlock` never drops the Neural memory digest section

Also exported for hosts: `buildNcpESlices`, `mergeEcanEffectiveConfig`, `isEpisodicLaunderingText` / `isTrustedTaggedEpisodicCommit`.

### Chat vs automated (`agentInteractionType`)

| | **`chat`** (default) | **`automated`** |
|---|---------------------|-----------------|
| Use | Interactive companion, human-in-the-loop | Instruction-pack runners, eval harness child scopes |
| User tail divider | `OWM_CURRENT_USER_DIVIDER` | `OWM_TASK_BRIEF_DIVIDER` |
| `afterLastToolTurn` | ignored | Session status user message after last tool turn |
| `finalTrailingUser` | optional exhaustion nudge | optional (after Session status) |

```mermaid
flowchart TD
  synth[Synthetic user: CRITICAL Host Session todos Neural brief]
  toolTurn[Last assistant plus tool turn]
  status[afterLastToolTurn automated only]
  final[finalTrailingUser chat and automated]
  synth --> toolTurn --> status --> final
```

### Chat indicators (NCP / session UI)

- **`currentWindowPromptTokenPair`** — latest-turn ECAN vs baseline window (not lifetime sum).
- **`formatSessionSavingsMicroLabel`** — pass `ncpBenchmarkMode` + NCP **arm** for `Arm {id} (full history|OWM projection) — Token usage ~… · Baseline ~…`; helpers `formatNcpBenchArmSessionLabel`, `ncpBenchArmProjectionHint`, `NCP_BENCH_ARM_FULL_HISTORY` (arms `a`/`c` full history, `b`/`ecan` projection).
- Turn-level chips may still say ECAN/Baseline — host component choice.

**App-specific forever:** tool catalog names, pack missions, UI/assurance catalog ids, product prompt copy.

CCP stage order for hosts: see `@ecan-framework/node` CHANGELOG — *Host CCP contract (reference hosts)*.

**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**Homepage / DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

## License

Copyright © 2026 Michael Ballhaus, Ambient Technology Group.

This **software** package is licensed under the [Apache License 2.0](./LICENSE) (see also [`NOTICE`](./NOTICE)).

The ECAN **framework specification** is separately licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — see [`../../design/ecan/LICENSE.md`](../../design/ecan/LICENSE.md).
