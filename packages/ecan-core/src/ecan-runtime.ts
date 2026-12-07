import type { AssurancePolicy } from "./assurance-policy.js";
import { coerceAssurancePolicy } from "./assurance-policy.js";
import type { ToolSurfaceAdapter } from "./tool-surface.js";
import { defaultToolSurfaceAdapter } from "./tool-surface.js";

/**
 * Per-session / per-call ECAN context — prefer over bare profile strings.
 * Hosts inject tool surface adapters; SQLite remains host-owned (node package).
 */
export type EcanRuntime = {
  assurance: AssurancePolicy;
  tools: ToolSurfaceAdapter;
};

export type CreateEcanRuntimeInput = {
  assurance?: AssurancePolicy | string;
  tools?: Partial<ToolSurfaceAdapter> | ToolSurfaceAdapter;
  defaultProfile?: "baseline" | "standard" | "high-assurance";
};

export function createEcanRuntime(input: CreateEcanRuntimeInput = {}): EcanRuntime {
  const assurance = coerceAssurancePolicy(
    input.assurance,
    input.defaultProfile ?? "standard",
  );
  const tools: ToolSurfaceAdapter = {
    ...defaultToolSurfaceAdapter,
    ...(input.tools ?? {}),
    classifyOffload:
      input.tools?.classifyOffload ?? defaultToolSurfaceAdapter.classifyOffload,
    recallToolName:
      input.tools?.recallToolName ?? defaultToolSurfaceAdapter.recallToolName,
    argAuditFamily:
      input.tools?.argAuditFamily ?? defaultToolSurfaceAdapter.argAuditFamily,
  };
  return { assurance, tools };
}
