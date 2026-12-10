import {
  buildToolResultDigest,
  classifyToolResultOffload,
  digestSummaryForTool,
  formatDigestSummary,
  formatToolResultPointerMessage,
  buildToolResultPointerPayload,
  type EcanToolResultOffloadMode,
  type ToolRegistry,
  type ToolResultDigest,
  type ToolResultOffloadClass,
  type ToolSurfaceAdapter,
  defaultToolSurfaceAdapter,
} from "@ecan-framework/core";
import { appendOwmLedgerEvent } from "./owm-ledger-store.js";
import { peekNextOwmTurnIndex } from "./owm-store.js";

export type RenderAndLedgerToolResultInput = {
  toolName: string;
  fullText: string;
  offloadMode: EcanToolResultOffloadMode;
  /** Prefer adapter from createEcanRuntime; falls back to default. */
  adapter?: ToolSurfaceAdapter;
  registry?: ToolRegistry;
  sessionId: string;
  agentScope?: string;
  /** When omitted, derived from peekNextOwmTurnIndex(sessionId, agentScope) - 1. */
  turnIndex?: number;
  eventType?: string;
  /** Extra payload fields merged into ledger event. */
  extraPayload?: Record<string, unknown>;
  /** When false, skip ledger append (digest still computed). Default true. */
  appendLedger?: boolean;
  bodyMaxChars?: number;
};

export type RenderAndLedgerToolResultOutput = {
  modelText: string;
  ledgerEventId?: string;
  digestSummary?: string;
  klass: ToolResultOffloadClass;
  digest?: ToolResultDigest;
  offloaded: boolean;
};

/**
 * Render a tool result for the model under host offload mode, optionally
 * appending the full body to the OWM ledger and returning a pointer message.
 */
export function renderAndLedgerToolResult(
  input: RenderAndLedgerToolResultInput,
): RenderAndLedgerToolResultOutput {
  const adapter = input.adapter ?? defaultToolSurfaceAdapter;
  const offload = input.offloadMode;
  const fullText = input.fullText;
  const toolName = input.toolName;

  if (offload === "inline") {
    return {
      modelText: fullText,
      klass: "inline",
      offloaded: false,
    };
  }

  const recallName = adapter.recallToolName?.trim();
  if (recallName && toolName === recallName) {
    return {
      modelText: fullText,
      klass: "inline",
      offloaded: false,
    };
  }

  const klass = classifyToolResultOffload(toolName, adapter);
  if (klass === "inline") {
    return {
      modelText: fullText,
      klass,
      offloaded: false,
    };
  }

  if (offload !== "pointer" && offload !== "hybrid") {
    return {
      modelText: fullText,
      klass,
      offloaded: false,
    };
  }

  const digest = buildToolResultDigest(toolName, fullText, adapter);
  const digestSummary = input.registry
    ? digestSummaryForTool(input.registry, toolName, digest)
    : formatDigestSummary(toolName, digest);

  // Prefer semantic digest.ok when the registry digest set it; else body.ok.
  let ok = true;
  if (digest && typeof digest.ok === "boolean") {
    ok = digest.ok;
  } else {
    try {
      const parsed = JSON.parse(fullText) as { ok?: boolean };
      if (parsed && typeof parsed === "object" && parsed.ok === false) ok = false;
    } catch {
      /* non-JSON */
    }
  }

  let ledgerEventId = "";
  const turnIndex =
    typeof input.turnIndex === "number"
      ? input.turnIndex
      : Math.max(0, peekNextOwmTurnIndex(input.sessionId, input.agentScope) - 1);

  if (input.appendLedger !== false) {
    try {
      const event = appendOwmLedgerEvent({
        sessionId: input.sessionId,
        agentScope: input.agentScope,
        turnIndex,
        eventType: input.eventType ?? "tool_result",
        payload: {
          toolName,
          ok,
          body: fullText.slice(0, input.bodyMaxChars ?? 200_000),
          digest: digest ?? null,
          digestSummary,
          ...(input.extraPayload ?? {}),
        },
      });
      ledgerEventId = event.id;
    } catch {
      /* host may not have SQLite configured in unit tests */
    }
  }

  if (ledgerEventId) {
    return {
      modelText: formatToolResultPointerMessage(
        buildToolResultPointerPayload({
          ledgerEventId,
          toolName,
          ok,
          byteLen: fullText.length,
          actionHint: digestSummary,
          offloadClass: klass,
          digest: digest ?? { note: "digest unavailable" },
          recallTool: adapter.recallToolName,
        }),
      ),
      ledgerEventId,
      digestSummary,
      klass,
      digest,
      offloaded: true,
    };
  }

  return {
    modelText: JSON.stringify({
      ok: true,
      ecanOffload: offload,
      pointer: true,
      class: klass,
      digest: digest ?? { note: "opaque tool result; full body on trail" },
      note: "Full payload retained on run trail tool_result event",
      recallTool: adapter.recallToolName,
    }),
    digestSummary,
    klass,
    digest,
    offloaded: true,
  };
}
