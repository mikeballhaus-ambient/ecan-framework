# OWM projection (reference hosts)

`@ecan-framework/core` shapes **model-facing context** from host-owned state. It does not run tools, read SQLite, or own product copy.

See also: [`tool-registry.md`](./tool-registry.md), [`@ecan-framework/node` host-session-todos](../../ecan-node/docs/host-session-todos.md).

## Building the projection block

1. Read **checklist** rows from the **host source of truth** (same ids as the host todo tool), not `listOwmTodos()` UUIDs when using a foreign mirror.
2. Call **`buildOwmProjectionBlock`** (checkpoints + rollup turns) or assemble **`buildNeuralMemoryHintsSection`** directly with:
   - `todos`, `ledgerPointers`, `todoToolName`, `recallToolName`
   - optional `submitToolName` for CRITICAL checklist discipline
3. Optionally **`shrinkOwmProjectionBlock`** under a char cap — Neural memory digest section is **never** dropped.

## `projectMessagesForOwm`

Collapses non-system history into **system** + **synthetic user** (+ optional last tool turn + trailing users).

| Field | `chat` (default) | `automated` |
|-------|------------------|-------------|
| `agentInteractionType` | default | pack runners, eval harnesses, child scopes |
| Trailing user in synthetic block | `OWM_CURRENT_USER_DIVIDER` + last user text | `OWM_TASK_BRIEF_DIVIDER` + brief text |
| `afterLastToolTurn` | **ignored** | second user after last tool turn (Session status) |
| `finalTrailingUser` | applied | applied (after `afterLastToolTurn` if set) |
| `checklistLead` | ordered before other steering + block | same |
| `preserveLastToolTurn` | default `true` | default `true` |

### Typical message order (automated)

```text
system
user  → CRITICAL / Host lead / Session todos / Neural / episodic / … / task brief
assistant + tool …  (last tool turn, when preserved)
user  → Session status (+ OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE when host uses it)
user  → finalTrailingUser (e.g. buildDelegationExhaustionSteering)
```

### Typical message order (chat — e.g. Big Brain)

Default **`chat`**: no `afterLastToolTurn`. Host may still set **`finalTrailingUser`** for exhaustion nudges. Big Brain does not use automated pack brief labeling.

```ts
import {
  projectMessagesForOwm,
  buildOwmProjectionBlock,
  OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE,
  buildDelegationExhaustionSteering,
} from "@ecan-framework/core";

const projectionBlock = buildOwmProjectionBlock(checkpoints, {
  neuralMemoryHints: neuralSection,
  submitToolName: "submit_result",
});

const { messages } = projectMessagesForOwm({
  messages: prior,
  checklistLead: hostChecklistLead,
  projectionBlock,
  agentInteractionType: "automated",
  afterLastToolTurn: `• Session status (…)\n\n${OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE}`,
  finalTrailingUser: buildDelegationExhaustionSteering({
    spawnRemaining: 0,
    spawnMax: 3,
    delegateDigestBodies: [],
  }),
});
```

## Delegation exhaustion (soft steer)

**`buildDelegationExhaustionSteering`** returns text for **`finalTrailingUser`**. It does not refuse tools — hosts enforce spawn budget separately.

Inputs include `spawnRemaining` / `spawnMax` and optional delegate digest bodies (match `spawn_budget_exceeded`, child `failure`, etc.).

## Chat indicators (NCP bench)

- **`currentWindowPromptTokenPair`** — ECAN vs baseline for the **latest** context window (session UI).
- **`formatSessionSavingsMicroLabel`** — when `ncpBenchmarkMode` and NCP arm are set: arm label + projection hint + token usage / baseline.
- NCP arms **`a`** / **`c`**: full history; **`b`** / **`ecan`**: OWM projection (`NCP_BENCH_ARM_FULL_HISTORY`).

Per-turn chips may still say “ECAN / Baseline”; that is host UI choice.

## Host-owned forever

Tool names, pack missions, steering prose, SQLite wiring, and agent loop order stay in the host app. Core exports formatters and contracts only.