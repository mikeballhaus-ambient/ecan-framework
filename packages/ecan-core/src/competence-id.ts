/**
 * Vendor-neutral competence id suggestion (e.g. `acme.program.foo.v1`).
 * Product apps supply their own prefix (`bb.program.`, …).
 */
function slugFromDisplayName(displayName: string, maxLen = 48): string {
  return displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen);
}

export function suggestCompetenceId(input: {
  /** Prefix including trailing dot, e.g. `bb.program.` or `acme.mcp.` */
  prefix: string;
  displayName: string;
  taken: readonly string[];
  fallbackSlug: string;
}): string {
  const prefix = input.prefix.endsWith(".")
    ? input.prefix
    : `${input.prefix}.`;
  const baseSlug = slugFromDisplayName(input.displayName) || input.fallbackSlug;
  const used = new Set(input.taken);
  for (let v = 1; v < 200; v++) {
    const id = `${prefix}${baseSlug}.v${v}`;
    if (!used.has(id)) return id;
  }
  return `${prefix}${baseSlug}.v${Date.now()}`;
}
