# Host session todos vs OWM todos

ECAN reference hosts almost always have **two related layers** for checklists. They are easy to confuse for agents if you project both or use the wrong id space.

## Roles

| Layer | Who owns it | Id shape | Agent should use |
|-------|-------------|----------|------------------|
| **Host checklist (source of truth)** | Host app (in-memory, UI DB, MCP session store, …) | Stable host ids (`todo-spawn-1`, MCP item id, …) | **Yes** — tool calls + Neural “session todos” |
| **OWM `owm_todos` (SQLite)** | `@ecan-framework/node` | UUID rows in `owm_todos` | **No** as the primary checklist API when you mirror from a host tool |

OWM todos exist so **`commitOwmCheckpoint`** can record `openTodoIds` / `completedTodoIds`, turn traces can list todos, assurance can audit provenance, and hosts can query history after compaction. They are **persistence and observability**, not a second checklist product unless your host deliberately has **no** foreign todo tool and writes OWM directly.

## Recommended agent path (foreign mirror)

Most hosts (void `manage_todos`, Lab-style `todo_add`, etc.) should follow:

```text
Agent → host todo tool → host SoT updated
       → syncOwmTodosFromForeignList(...) → OWM mirror (best-effort after tool result)
       → project OWM: Neural todos built from host SoT (not from listOwmTodos)
```

1. **Mutate** the host store inside the host todo tool handler (or immediately after a successful invoke).
2. **Mirror** into OWM with **`syncOwmTodosFromForeignList`** so checkpoints stay aligned.
3. **Project** with **`buildOwmProjectionBlock`** / **`buildNeuralMemoryHintsSection`**, passing:
   - `todos`: `{ id, title, status }[]` read from **host SoT** (same ids the agent uses in `merge:true` updates).
   - `todoToolName`: your host tool name (void: `manage_todos`; other hosts: `todo_add`, `memory_todo_mutate`, …).
   - `recallToolName`: your ledger recall tool.

Neural copy uses `todoToolName` in the header so the model knows which tool to call. **Do not** pass `listOwmTodos()` into Neural hints when the agent edits the foreign list — OWM ids are UUIDs the agent never saw.

### `syncOwmTodosFromForeignList` contract

```ts
syncOwmTodosFromForeignList({
  sessionId,
  agentScope,           // e.g. root, root.c1 — per-agent partition
  items: ForeignTodoItem[],  // { id, content|title, status } from host SoT
  idMarker,             // stored in OWM `detail`, e.g. `voidTodoId=`, `labTodoId=`
  mapStatus,            // foreign status → OwmTodoStatus (pending|in_progress|done|cancelled)
  assuranceProfile,
  turnIndex?,
  idMap,                // Map<foreignId, owmUuid> — host keeps per session+scope; mutated in place
});
```

- **Adds** OWM rows for new foreign ids (`detail` = `idMarker + foreignId`).
- **Updates** status when title unchanged; **title change** cancels old row and re-adds (mapped id refreshed).
- **Cancels** OWM rows whose foreign id disappeared from the host list.
- Returns `{ ok, changed }`; failures should **warn**, not break the agent path — host SoT remains authoritative.

### Void reference binding

- SoT: `server/src/tools/todos.ts` (`runId::agentId`).
- Tool: `manage_todos` → UI via `agent_todos_updated`.
- Mirror: `syncVoidOwmTodos` → `voidTodoId=` (`server/src/ecan/owm-todo-sync.ts`).
- Neural: `voidRunTodosToNeuralHints` → `listTodos()`, `todoToolName: 'manage_todos'`.

## What `mutateOwmTodos` is for

**`mutateOwmTodos`** is the **low-level SQLite write API** for `owm_todos`. It is not “the wrong path” — it is the **only** write path into OWM. Agent-facing hosts often **do not call it from the model loop** because the model goes through a host todo tool + mirror instead.

Use **`mutateOwmTodos` directly** when:

| Use case | Example |
|----------|---------|
| **Foreign mirror** | `syncOwmTodosFromForeignList` batches add/update/cancel via `mutateOwmTodos` internally |
| **Orchestrator seeding** | `orchestratorTodosFromUserMessage` — regex “remind me to …” before LLM, `provenance: "orchestrator"` |
| **OWM-native todo tools** | Host exposes MCP `memory_todo_*` / `todo_add` where the **implementation** writes OWM and returns rows to the model (SoT and OWM coincide; host may still stash a foreign key in `detail`) |
| **Host integration / admin** | Wrappers like void’s `mutateVoidOwmTodos`, tests, proof matrix, one-off backfill |
| **Assurance** | `blockModelHypothesisTodos` can refuse `provenance: "model_hypothesis"` mutations at this layer |

Use **`syncOwmTodosFromForeignList`** when:

- The agent has a **named host todo tool** with stable ids you want in prompts, UI, and `submit_result` gates.
- You need OWM checkpoints without teaching the model OWM UUIDs.

**Void pack runner:** enforcement (`openTodos`, checklist lag) reads **host SoT**; mirror runs after mutating `manage_todos`. `mutateVoidOwmTodos` exists for tests/integration, not the default agent loop.

## Richer todo shapes (priority, links, structured fields)

ECAN’s **portable** surfaces are intentionally thin. Hosts with complex items keep the **full record in host SoT** and decide how much crosses each boundary:

| Boundary | What ECAN carries today | Host with rich items |
|----------|-------------------------|----------------------|
| **Host SoT** | Host-defined (any shape) | Source of truth: priority, owner, due date, deps, JSON blobs, … |
| **Agent tool JSON** | Host-defined tool schema | Return the **full** shape on list/mutate (void keeps `id` / `content` / `status` only). |
| **Neural projection** | `OwmTodoHintLine`: `id`, `status`, `title` only | Build `title` with a host formatter (one-line summary or full text — compact-not-truncate on titles). Extra fields are **not** separate Neural columns unless you extend core. |
| **`manage_todos` / registry digest** | `ToolResultDigest.todos[]` rows (`id`, `title`, `status` in default builders) | Per-tool `buildDigest` can include additional keys if the tool body carries them. |
| **OWM mirror (`syncOwmTodosFromForeignList`)** | `ForeignTodoItem`: `id`, `content` \| `title`, `status` → OWM `title` + `detail` | Sync maps **one string** to OWM `title` and uses `detail` for `idMarker + foreignId` only. It does **not** round-trip arbitrary properties. Status updates apply when the mirrored **title string** is unchanged. |
| **OWM direct (`mutateOwmTodos`)** | `add`: `title` (≤500), optional `detail` (≤2000); `updates`: status only | OWM-native hosts can stash JSON/metadata in `detail` (mind the marker prefix if you also foreign-sync). No typed columns beyond title/status/detail. |

**Practical pattern for foreign-mirror hosts:**

1. Store the rich item in **host storage**.
2. Expose it fully in **tool results** (and UI).
3. For **Neural**, map each item to `{ id, status, title: formatForProjection(item) }` from SoT — same ids the agent uses in `merge:true` calls.
4. For **OWM checkpoint mirror**, pass `items` with `content`/`title` = that same projection string (or a shorter mirror title). Treat OWM as **index + checkpoint ids**, not a replica of your domain model.
5. If the agent needs fields not shown in Neural, it **lists via the host todo tool** (full JSON) or **`memory_get`** for ledger bodies — same as void.

**Title churn:** sync compares the mirrored title string; changing only non-title fields without changing the mirrored string leaves OWM title as-is (status still updates). If your formatter embeds priority/due date in `title`, a change there looks like a title change (cancel + re-add in OWM). Prefer stable ids and put volatile display in tool list output, or evolve sync to support optional `detail` payloads (host-owned convention).

**OWM-native alternative:** If the host todo tool **is** `mutateOwmTodos` (MCP session todos), the model works with OWM UUIDs and `detail` for extensions — different tradeoff, no foreign id map.

## Checkpoint coupling

`commitOwmCheckpoint` snapshots **`listOpenTodoIds` / done ids from OWM**, not from the host map. If mirror sync is skipped or fails, Neural + UI can still match host SoT while checkpoint todo metadata lags. Hosts should mirror on every mutating todo tool result when ECAN is on.

## Agent scope

Both host SoT and OWM mirror are **per `agentScope`** (void: `agentId` — `root`, `root.c1`, …). Parent Neural hints must not merge child checklists; filter ledger pointers the same way.

## Projection after todos (automated hosts)

When the host uses **`agentInteractionType: 'automated'`** (pack runners), call **`projectMessagesForOwm`** with:

- **`projectionBlock`** from host SoT todos (not OWM UUID list)
- **`afterLastToolTurn`** — optional Session status echo + **`OWM_AFTER_BRIEF_NEXT_ACTION_NUDGE`**
- **`finalTrailingUser`** — e.g. **`buildDelegationExhaustionSteering`** when spawn budget is exhausted

Interactive **`chat`** hosts (default) ignore `afterLastToolTurn` but may still use `finalTrailingUser`. Details: [`packages/ecan-core/docs/owm-projection.md`](../../packages/ecan-core/docs/owm-projection.md).

## Related exports

| Package | API |
|---------|-----|
| `@ecan-framework/node` | `syncOwmTodosFromForeignList`, `mutateOwmTodos`, `listOwmTodos`, `orchestratorTodosFromUserMessage` |
| `@ecan-framework/core` | `buildNeuralMemoryHintsSection`, `buildNeuralSessionTodosSection`, `buildNeuralChecklistDisciplineLine`, `buildOwmProjectionBlock`, `projectMessagesForOwm` (`agentInteractionType`, `afterLastToolTurn`, `finalTrailingUser`), `buildChecklistPrimacyLead`, `buildDelegationExhaustionSteering`, checklist lag/offload steering |

Normative framework specs live under the ECAN monorepo `design/ecan/` (CC BY 4.0). This doc is **host implementation** guidance for npm packages.