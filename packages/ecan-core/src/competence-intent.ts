import type { CompetenceIntent } from "./ecan.js";

/**
 * Turn intent is derived from the chat tab scope (Knowledge + MCP toggles),
 * not from user wording or the P0 compiler LLM.
 */
export function inferCompetenceIntentFromScope(input: {
  useRag: boolean;
  datasetIdsInScope: string[];
  toolsActive: boolean;
  mcpServerIdsInScope: string[];
}): CompetenceIntent {
  const retrieveAllowed =
    input.useRag && input.datasetIdsInScope.length > 0;
  const toolsAllowed =
    input.toolsActive && input.mcpServerIdsInScope.length > 0;
  if (toolsAllowed && !retrieveAllowed) return "tool_task";
  return "answer";
}