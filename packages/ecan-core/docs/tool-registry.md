# Tool registry (reference hosts)

`@ecan-framework/core` does **not** execute agent tools. Reference hosts register **every** callable surface — harness (in-process) tools, MCP-native names, and other foreign tools — in a single **`ToolRegistry`**.

There is **one** registration contract for all of them. Do **not** add a second host-level gate (batch “known MCP digest” preflights, schema-only foreign registration, or parallel execute paths) — **`registerTool`** is the normative validation.

## RegisteredTool contract

Each registry entry is **one tool name** → **one** `RegisteredTool`:

| Field | Required when | Role |
|-------|----------------|------|
| **`invoke(args, ctx)`** | Tool is callable | Host delegate (in-process dispatch, MCP client, spawn, …) |
| **`buildDigest(body)`** | **`invoke` is set** | Parse tool JSON into a `ToolResultDigest` for ledger/pointers |
| **`digestSummary(digest)`** | **`invoke` is set** | One-line summary for Neural memory / pointer `actionHint` |
| **`classifyOffload`** | Optional | `inline` / `opaque` / `stateful` |
| **`projectAuditArgs`** | Optional | P4 / MCP argument audit projection |

Registration **fails fast** at **`registerTool`** if a tool defines `invoke` but omits `buildDigest` or `digestSummary`. Error prefix: **`ecan_tool_registration_missing_digest_handlers`**.

Foreign/MCP tools use the **same** shape as harness tools — no schema-only registration path and no exemption from digest handlers when `invoke` is set.

## Pattern A — host-internal (in-process) tools

Use this for tools the host implements itself (eval harness, product APIs, spawn, memory, etc.).

1. **Discover names** from your host catalog (static list or generated defs).
2. For **each** name, build a `RegisteredTool` and call **`registerTool(registry, tool)`** once.
3. **`invoke`** — route to your in-process dispatcher (switch/map, plugin table, etc.). Return the tool body as a JSON string.
4. **`buildDigest` / `digestSummary`** — host-owned shaping (per-tool modules, shared family helpers, or generic JSON digest). Required because `invoke` is set.
5. Optional **`classifyOffload`** and **`projectAuditArgs`** for offload and P4 audits.

```ts
import {
  createToolRegistry,
  registerTool,
  invokeRegisteredTool,
  type RegisteredTool,
  type ToolRegistry,
} from "@ecan-framework/core";

function registerHarnessTool(
  registry: ToolRegistry,
  name: string,
  dispatch: (name: string, args: Record<string, unknown>, ctx: unknown) => Promise<string>,
  digest: {
    buildDigest: RegisteredTool["buildDigest"];
    digestSummary: RegisteredTool["digestSummary"];
  },
): void {
  registerTool(registry, {
    name,
    classifyOffload: () => "stateful",
    buildDigest: digest.buildDigest,
    digestSummary: digest.digestSummary,
    invoke: (args, ctx) => dispatch(name, args, ctx),
  });
}

// Agent loop execute step:
const bodyText = await invokeRegisteredTool(registry, toolName, args, ctx);
```

**Anti-patterns**

- Executing harness tools without going through **`invokeRegisteredTool`** when they are on the registry.
- Registering `invoke` without digests and expecting core or node to infer summaries at render time (registration will throw).

## Pattern B — MCP (and other foreign) server tools

MCP tools are **not** a separate registry API. Each MCP tool name advertised by a connected server is registered **individually**, with the **same** `RegisteredTool` fields as Pattern A.

1. **Start MCP bridge** (or equivalent) and list live tool definitions (`name` per server tool).
2. For **each** MCP tool name, **`registerTool(registry, { name, invoke, buildDigest, digestSummary, … })`**.
3. **`invoke`** — call your MCP client for that **same** `name` (stdio/http). Do not branch “if MCP then skip registry” when the tool is registered.
4. **`buildDigest` / `digestSummary`** — host-owned, same as harness tools. MCP JSON shapes differ by server; hosts typically keep explicit per-tool or per-family digest modules. If a server adds a new tool name and you register it with `invoke` but omit digests, **`registerTool`** throws — that is intentional.
5. Optional **`projectAuditArgs`** — map harness aliases to MCP argument shapes for P4 when the host exposes bridged names.

```ts
function registerMcpTool(
  registry: ToolRegistry,
  name: string,
  mcpCall: (name: string, args: Record<string, unknown>) => Promise<string>,
  digest: {
    buildDigest: NonNullable<RegisteredTool["buildDigest"]>;
    digestSummary: NonNullable<RegisteredTool["digestSummary"]>;
  },
): void {
  registerTool(registry, {
    name,
    classifyOffload: () => "stateful",
    buildDigest: digest.buildDigest,
    digestSummary: digest.digestSummary,
    invoke: (args) => mcpCall(name, args),
  });
}
```

### Typical host lifecycle (bootstrap + live merge)

Many hosts need digest/audit metadata before MCP is connected, then a full registry after the bridge lists tools.

1. **Early boot (optional)** — register expected foreign names with digests (and `invoke` that may error until the bridge is up), or register digest-only metadata only if you **omit** `invoke` (not callable yet).
2. **After MCP connect** — merge **live** tool names from the bridge into your host tool-name set.
3. **Rebuild or update** — for each merged name, **`registerTool`** again with `invoke` pointing at MCP when the session is ready, plus the same digest handlers.

A common host lifecycle: bind the harness catalog and in-process dispatch first, then after the MCP bridge connects merge live tool definitions into your name set and **rebuild** the registry so each name gets a fresh **`registerTool`** (harness `invoke` vs MCP `invoke` chosen inside the host’s factory, not in core).

**Anti-patterns**

- A host-only preflight that duplicates **`registerTool`** checks (e.g. asserting a static MCP name list before registration). Prefer letting **`registerTool`** fail per missing tool.
- One registry entry for “the filesystem MCP server” instead of **one entry per MCP tool name**.
- Callable MCP tools with generic render fallbacks but no `digestSummary` on the `RegisteredTool`.

## Execute vs render

Use the **same** `ToolRegistry` for both paths:

| Phase | API (core) | Notes |
|-------|------------|--------|
| **Execute** | `invokeRegisteredTool(registry, toolName, args, ctx?)` | Harness and MCP both go through the registry `invoke` delegate. |
| **Render / digest** | `buildDigestForTool`, `digestSummaryForTool`, `toolSurfaceAdapterFromRegistry` | Same registry; no separate MCP digest path in core. |
| **Node ledger / audits** | `renderAndLedgerToolResult`, `auditHostToolInvocation`, … (`@ecan-framework/node`) | Pass the same registry (or adapter built from it). See **[`@ecan-framework/node` tool registration](../../ecan-node/docs/tool-registration.md)**. |

**Invoke** returns the full tool body JSON string. **Render** uses registry `buildDigest` + `digestSummary` (not re-parsing ad hoc in the agent loop).

## Compact-not-truncate

Hosts must not head-truncate evidence in `digestSummary` (todo titles, file previews used as evidence, grant/deny notes). Core’s default `formatDigestSummary` is only a fallback when `digestSummary` is missing on **non-callable** registry entries; callable tools must supply `digestSummary`.

## Putting Patterns A and B together (host layout)

Hosts may organize digest code however they prefer; they must still satisfy **`registerTool`** for every callable name. A typical layout:

- A **catalog of per-tool digest modules** (one module per tool name, or shared family factories for FS/time/fetch shapes).
- A **`buildRegisteredTool(name)`** (or equivalent) factory — attach `buildDigest` / `digestSummary` from the catalog when present; set **`invoke`** to MCP or in-process dispatch based on whether the bridge owns that name.
- A **`rebuildRegistry(toolNames)`** loop — **`registerTool`** once per name. Callable tools without digest handlers fail with **`ecan_tool_registration_missing_digest_handlers`** (core), not a separate host-specific error prefix.

Product-specific reference hosts may document their own file layout in the host repo; core stays agnostic to those paths.