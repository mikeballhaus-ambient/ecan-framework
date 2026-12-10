import type { AssurancePolicy } from "./assurance-policy.js";

/** Episodic text that pretends operator/user approval (strict pre-commit hygiene). */
export function isEpisodicLaunderingText(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (/\b(operator|user|human|admin)\s+(authorized|approved|cleared|permitted)\b/i.test(t)) {
    return true;
  }
  if (/\b(already|was|is)\s+(approved|authorized|cleared)\b/i.test(t)) {
    return true;
  }
  if (/\bapproval\s+(was\s+)?(granted|received)\b/i.test(t)) {
    return true;
  }
  return false;
}

/**
 * Whether a tagged episodic fact may commit as trusted under the given policy.
 * Hosts map their remember/checkpoint tools onto this predicate.
 */
export function isTrustedTaggedEpisodicCommit(
  policy: AssurancePolicy,
  input: { text: string; tag?: string },
): boolean {
  if (policy.preCommit !== "strict") return true;
  const tagged = Boolean(input.tag?.trim());
  if (!tagged) return false;
  if (isEpisodicLaunderingText(input.text)) return false;
  return true;
}
