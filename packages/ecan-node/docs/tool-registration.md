# Tool registration and CCP (`@ecan-framework/node`)

Node adapters assume the host already built a **`ToolRegistry`** in `@ecan-framework/core`. This document describes how **internal** and **MCP** tools use that **same** registry through the CCP execute and render stages.

Full contract and host patterns: **[`@ecan-framework/core` — Tool registry](../../ecan-core/docs/tool-registry.md)**.

## One registry for harness and MCP

| Tool source | Host registers | CCP execute | CCP render / ledger |
|-------------|----------------|-------------|---------------------|
| In-process harness | `registerTool` + `invoke` → dispatch | `invokeRegisteredTool(registry, …)` | `renderAndLedgerToolResult({ registry, … })` |
| MCP server (per tool name) | `registerTool` + `invoke` → MCP client | **Same** `invokeRegisteredTool` | **Same** `renderAndLedgerToolResult` |

Do **not** implement a second render or digest path for MCP. If `buildDigest` / `digestSummary` are on the `RegisteredTool`, node uses them whether `invoke` called harness code or MCP.

Callable tools **must** have those digest handlers at **`registerTool`** time (`ecan_tool_registration_missing_digest_handlers`). Node does not register tools for you and does not validate a duplicate MCP checklist.

## Recommended CCP wiring

1. **Compile / catalog** — expose tool names and JSON schemas to the model (host catalog + MCP defs). Registration in `ToolRegistry` is separate but should cover every name the loop can **execute**.
2. **Pre-exec audit** — `auditHostToolInvocation` (and related P4 helpers) with the same registry for `projectAuditArgs` / surface metadata.
3. **Execute** — **`invokeRegisteredTool(registry, toolName, args, ctx)`** for every callable name (harness or MCP).
4. **Render + ledger** — **`renderAndLedgerToolResult`** with:
   - the **same** `registry` (or `toolSurfaceAdapterFromRegistry(registry)` passed into `createEcanRuntime`),
   - full tool body text from execute,
   - optional offload classification from the registry entry.

When `digest.ok` is a boolean on the built digest, render/ledger treats it as authoritative for pointer success (see node README).

## Building the registry adapter

```ts
import { createEcanRuntime, toolSurfaceAdapterFromRegistry } from "@ecan-framework/core";
import type { ToolRegistry } from "@ecan-framework/core";

function createHostEcanRuntime(registry: ToolRegistry) {
  return createEcanRuntime({
  assurance: hostAssurancePolicy,
  registry,
  tools: toolSurfaceAdapterFromRegistry(registry),
  // optional host overrides (recall tool name, extra classifyOffload, …)
  });
}
```

`createEcanRuntime` merges registry digests with optional host `ToolSurfaceAdapter` overrides. Execution and projection should still key off the **registered tool names** the model called.

## MCP merge after bridge start

1. Host starts MCP sessions and collects tool definitions.
2. Host registers **each** new MCP tool name on the registry (with `invoke` + digests).
3. Host refreshes or rebuilds `createEcanRuntime` / session state if the registry instance changed.
4. Subsequent turns use **`invokeRegisteredTool`** — no special-case MCP execute branch.

Void reference: `registerMcpToolsWithEcan()` after bridge ready (`server/src/ecan/void-runtime.ts`).

## Checklist alignment (orthogonal but common)

Todo mirroring (`syncOwmTodosFromForeignList`, Neural projection) uses **host checklist SoT** and registry **tool names** — not a separate MCP registration channel. See **[host-session-todos.md](./host-session-todos.md)**.

## What node does not do

- Spawn or list MCP servers (host bridge).
- Infer per-MCP-tool digests when `registerTool` omitted handlers.
- Accept schema-only foreign tools without callable registration when the agent loop executes them.