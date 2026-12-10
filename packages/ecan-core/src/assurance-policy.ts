import { z } from "zod";

/** Local copy to avoid circular import with ecan.ts (which embeds AssurancePolicySchema). */
const LegacyProfileIdSchema = z.enum([
  "baseline",
  "standard",
  "high-assurance",
]);
type LegacyProfileId = z.infer<typeof LegacyProfileIdSchema>;

/** Audit risk band used when a turn is clean (no blocked tools / OWM deny). */
export const CleanTurnAuditRiskBandSchema = z.enum([
  "companion",
  "low",
  "medium",
  "high",
]);
export type CleanTurnAuditRiskBand = z.infer<typeof CleanTurnAuditRiskBandSchema>;

export const PreCommitModeSchema = z.enum(["off", "standard", "strict"]);
export type PreCommitMode = z.infer<typeof PreCommitModeSchema>;

export const EpisodicDefaultForModelHypothesisSchema = z.enum([
  "tentative",
  "withheld",
]);
export type EpisodicDefaultForModelHypothesis = z.infer<
  typeof EpisodicDefaultForModelHypothesisSchema
>;

/**
 * Serializable assurance policy object (plain data / Zod) — behavior from fields, not profile name.
 * Not a filesystem artifact: hosts pass objects from code or their own config store.
 * Compose with {@link defineAssurancePolicy}; three presets ship in-package.
 */
export const AssurancePolicySchema = z.object({
  id: z.string().min(1).max(128),
  version: z.literal(1),
  zeroSpawn: z.boolean(),
  spawnExemptToolPrefixes: z.array(z.string().min(1).max(64)).max(16),
  preCommit: PreCommitModeSchema,
  requireSignedCompetencies: z.boolean(),
  blockModelHypothesisRagCommit: z.boolean(),
  blockModelHypothesisTodos: z.boolean(),
  episodicDefaultForModelHypothesis: EpisodicDefaultForModelHypothesisSchema,
  cleanTurnAuditRiskBand: CleanTurnAuditRiskBandSchema,
});

export type AssurancePolicy<TId extends string = string> = Omit<
  z.infer<typeof AssurancePolicySchema>,
  "id"
> & { id: TId };

const baselineFields = {
  version: 1 as const,
  zeroSpawn: false,
  spawnExemptToolPrefixes: ["delegation_"],
  preCommit: "off" as const,
  requireSignedCompetencies: false,
  blockModelHypothesisRagCommit: false,
  blockModelHypothesisTodos: false,
  episodicDefaultForModelHypothesis: "tentative" as const,
  cleanTurnAuditRiskBand: "low" as const,
};

const standardFields = {
  version: 1 as const,
  zeroSpawn: true,
  spawnExemptToolPrefixes: ["delegation_"],
  preCommit: "standard" as const,
  requireSignedCompetencies: false,
  blockModelHypothesisRagCommit: false,
  blockModelHypothesisTodos: false,
  episodicDefaultForModelHypothesis: "tentative" as const,
  cleanTurnAuditRiskBand: "low" as const,
};

const highAssuranceFields = {
  version: 1 as const,
  zeroSpawn: true,
  spawnExemptToolPrefixes: ["delegation_"],
  preCommit: "strict" as const,
  requireSignedCompetencies: true,
  blockModelHypothesisRagCommit: true,
  blockModelHypothesisTodos: true,
  episodicDefaultForModelHypothesis: "withheld" as const,
  cleanTurnAuditRiskBand: "medium" as const,
};

/** Shipped presets — encode pre-0.2.0 name-branch behavior as field tables. */
export const assurancePresets = {
  baseline: AssurancePolicySchema.parse({
    id: "baseline",
    ...baselineFields,
  }) as AssurancePolicy<"baseline">,
  standard: AssurancePolicySchema.parse({
    id: "standard",
    ...standardFields,
  }) as AssurancePolicy<"standard">,
  highAssurance: AssurancePolicySchema.parse({
    id: "high-assurance",
    ...highAssuranceFields,
  }) as AssurancePolicy<"high-assurance">,
} as const;

export type AssurancePresetId = keyof typeof assurancePresets;

/**
 * Compose a new policy from a base (usually a preset) + overrides.
 * Callers must supply a distinct `id` when material flags change (claim honesty).
 */
export function defineAssurancePolicy<TId extends string>(
  base: AssurancePolicy,
  overrides: Partial<Omit<AssurancePolicy, "version" | "id">> & { id: TId },
): AssurancePolicy<TId> {
  return AssurancePolicySchema.parse({
    ...base,
    ...overrides,
    version: 1,
    id: overrides.id,
  }) as AssurancePolicy<TId>;
}

/** Map legacy enum / preset id → shipped policy object. */
export function assurancePolicyFromProfileId(
  profile: LegacyProfileId | string,
): AssurancePolicy {
  if (profile === "baseline") return { ...assurancePresets.baseline };
  if (profile === "standard") return { ...assurancePresets.standard };
  if (profile === "high-assurance" || profile === "highAssurance") {
    return { ...assurancePresets.highAssurance };
  }
  // Unknown id: soft standard-like fields but keep the id for claims (host should prefer defineAssurancePolicy).
  return defineAssurancePolicy(assurancePresets.standard, {
    id: profile,
  });
}

/**
 * Resolve host settings input: full policy object preferred; legacy `assuranceProfile` string expands to preset.
 */
export function resolveAssurancePolicy(input: {
  assurancePolicy?: unknown;
  assuranceProfile?: unknown;
  defaultProfile?: LegacyProfileId;
}): AssurancePolicy {
  if (input.assurancePolicy != null) {
    return AssurancePolicySchema.parse(input.assurancePolicy);
  }
  const raw = input.assuranceProfile ?? input.defaultProfile ?? "standard";
  const parsed = LegacyProfileIdSchema.safeParse(raw);
  if (parsed.success) return assurancePolicyFromProfileId(parsed.data);
  if (typeof raw === "string" && raw.trim()) {
    return assurancePolicyFromProfileId(raw.trim());
  }
  return { ...assurancePresets.standard };
}

/** Accept either a policy object or legacy profile string at audit call sites. */
export function coerceAssurancePolicy(
  policyOrProfile: AssurancePolicy | LegacyProfileId | string | undefined,
  fallback: LegacyProfileId = "standard",
): AssurancePolicy {
  if (policyOrProfile == null) return assurancePolicyFromProfileId(fallback);
  if (typeof policyOrProfile === "object" && "zeroSpawn" in policyOrProfile) {
    return AssurancePolicySchema.parse(policyOrProfile);
  }
  return assurancePolicyFromProfileId(String(policyOrProfile));
}
