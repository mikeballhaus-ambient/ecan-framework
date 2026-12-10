import type { AssurancePolicy } from "./assurance-policy.js";
import { coerceAssurancePolicy } from "./assurance-policy.js";
import type { ToolSurfaceAdapter } from "./tool-surface.js";
import { defaultToolSurfaceAdapter } from "./tool-surface.js";
import type { ToolRegistry } from "./tool-registry.js";
import { toolSurfaceAdapterFromRegistry } from "./tool-registry.js";

/**
 * Per-session / per-call ECAN context — prefer over bare profile strings.
 * Hosts inject tool surface adapters; SQLite remains host-owned (node package).
 */
export type EcanRuntime = {
  assurance: AssurancePolicy;
  tools: ToolSurfaceAdapter;
  /** Explicit host tool registry (digests, invoke, audit arg projection). */
  registry?: ToolRegistry;
};

export type CreateEcanRuntimeInput = {
  assurance?: AssurancePolicy | string;
  tools?: Partial<ToolSurfaceAdapter> | ToolSurfaceAdapter;
  /** When set, digests/classifyOffload prefer registry entries over bare adapter. */
  registry?: ToolRegistry;
  defaultProfile?: "baseline" | "standard" | "high-assurance";
};

export function createEcanRuntime(input: CreateEcanRuntimeInput = {}): EcanRuntime {
  const assurance = coerceAssurancePolicy(
    input.assurance,
    input.defaultProfile ?? "standard",
  );

  const basePartial = input.tools ?? {};
  let tools: ToolSurfaceAdapter;
  if (input.registry) {
    tools = toolSurfaceAdapterFromRegistry(input.registry, {
      recallToolName:
        basePartial.recallToolName ?? defaultToolSurfaceAdapter.recallToolName,
      classifyOffload:
        basePartial.classifyOffload ?? defaultToolSurfaceAdapter.classifyOffload,
      argAuditFamily:
        basePartial.argAuditFamily ?? defaultToolSurfaceAdapter.argAuditFamily,
    });
    // Allow host override of buildDigest / classify after registry merge.
    if (basePartial.buildDigest) {
      const registryDigest = tools.buildDigest;
      const hostDigest = basePartial.buildDigest;
      tools = {
        ...tools,
        buildDigest: (toolName, fullText) => {
          const fromHost = hostDigest(toolName, fullText);
          if (fromHost !== undefined) return fromHost;
          return registryDigest?.(toolName, fullText);
        },
      };
    }
    if (basePartial.classifyOffload) {
      // Registry classify already falls back to basePartial.classifyOffload via
      // toolSurfaceAdapterFromRegistry — keep as-is.
    }
  } else {
    tools = {
      ...defaultToolSurfaceAdapter,
      ...basePartial,
      classifyOffload:
        basePartial.classifyOffload ?? defaultToolSurfaceAdapter.classifyOffload,
      recallToolName:
        basePartial.recallToolName ?? defaultToolSurfaceAdapter.recallToolName,
      argAuditFamily:
        basePartial.argAuditFamily ?? defaultToolSurfaceAdapter.argAuditFamily,
      buildDigest: basePartial.buildDigest ?? defaultToolSurfaceAdapter.buildDigest,
    };
  }

  return {
    assurance,
    tools,
    ...(input.registry ? { registry: input.registry } : {}),
  };
}
