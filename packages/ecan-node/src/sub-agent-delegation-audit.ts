import {
  DEFAULT_SUB_AGENT_POLICY,
  type SubAgentPolicy,
} from "@ecan-framework/core";
import { auditDelegationTaskBrief, type BriefAuditResult } from "./delegation-brief-audit.js";

export type SubAgentDelegationAuditInput = {
  taskBrief: string;
  policy?: Partial<SubAgentPolicy> | SubAgentPolicy;
  /** Catalog competence id for the child program template, if any. */
  childProgramTemplateId?: string | null;
  /** Requested child turn budget; compared to maxChildTurnsCap when > 0. */
  requestedMaxChildTurns?: number | null;
  /** Concurrent in-flight delegations for this parent (before this request). */
  activeDelegationCount?: number;
  /** When set and requireTodoTitleMatch, brief must contain a normalized form of this title. */
  linkedTodoTitle?: string | null;
};

export type SubAgentDelegationAuditResult =
  | {
      ok: true;
      /** Resolved template id after applying default (may be undefined if not required). */
      resolvedChildProgramTemplateId?: string;
    }
  | { ok: false; reason: string; riskCode: string };

function normalizeTitle(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Full SubAgentPolicy gate for host delegation / spawn tools.
 * Composes brief heuristics with template, turn-cap, concurrency, and todo-title rules.
 */
export function auditSubAgentDelegation(
  input: SubAgentDelegationAuditInput,
): SubAgentDelegationAuditResult {
  const policy: SubAgentPolicy = {
    ...DEFAULT_SUB_AGENT_POLICY,
    ...(input.policy ?? {}),
  };

  if (!policy.gateEnabled) {
    return {
      ok: true,
      resolvedChildProgramTemplateId:
        input.childProgramTemplateId?.trim() ||
        policy.defaultChildProgramTemplateId ||
        undefined,
    };
  }

  const briefAudit: BriefAuditResult = auditDelegationTaskBrief(
    input.taskBrief,
    policy.briefGateLevel,
    policy.blockedBriefPatterns ?? [],
  );
  if (!briefAudit.ok) {
    return briefAudit;
  }

  let resolved =
    (input.childProgramTemplateId?.trim() || undefined) ??
    policy.defaultChildProgramTemplateId;

  if (policy.requireChildProgramTemplate && !resolved) {
    return {
      ok: false,
      reason:
        "SubAgentPolicy requires childProgramTemplateId (none provided and no default)",
      riskCode: "child_template_required",
    };
  }

  const allowed = policy.allowedChildTemplateIds ?? [];
  if (resolved && allowed.length > 0 && !allowed.includes(resolved)) {
    return {
      ok: false,
      reason: `Child program template id not in allowlist: ${resolved}`,
      riskCode: "child_template_denied",
    };
  }

  if (policy.maxChildTurnsCap > 0) {
    const requested = input.requestedMaxChildTurns;
    if (
      typeof requested === "number" &&
      Number.isFinite(requested) &&
      requested > policy.maxChildTurnsCap
    ) {
      return {
        ok: false,
        reason: `Child maxTurns ${requested} exceeds SubAgentPolicy cap ${policy.maxChildTurnsCap}`,
        riskCode: "child_turns_cap",
      };
    }
  }

  if (policy.maxActiveDelegationsPerParent > 0) {
    const active = input.activeDelegationCount ?? 0;
    if (active >= policy.maxActiveDelegationsPerParent) {
      return {
        ok: false,
        reason: `Active delegations ${active} at SubAgentPolicy limit ${policy.maxActiveDelegationsPerParent}`,
        riskCode: "delegation_concurrency",
      };
    }
  }

  if (policy.requireTodoTitleMatch) {
    const title = input.linkedTodoTitle?.trim();
    if (!title) {
      return {
        ok: false,
        reason: "SubAgentPolicy requireTodoTitleMatch but no linkedTodoTitle provided",
        riskCode: "todo_title_missing",
      };
    }
    const briefNorm = normalizeTitle(input.taskBrief);
    const titleNorm = normalizeTitle(title);
    if (!titleNorm || !briefNorm.includes(titleNorm)) {
      return {
        ok: false,
        reason: "Delegation brief must mention the linked todo title",
        riskCode: "todo_title_mismatch",
      };
    }
  }

  return { ok: true, resolvedChildProgramTemplateId: resolved };
}
