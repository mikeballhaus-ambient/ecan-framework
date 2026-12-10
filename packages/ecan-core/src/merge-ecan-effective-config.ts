import type { AssurancePolicy } from "./assurance-policy.js";
import {
  EcanEffectiveConfigSchema,
  type EcanConfigSource,
  type EcanEffectiveConfig,
  type EcanHostSettings,
  type EcanToolResultOffloadMode,
} from "./ecan.js";

export type MergeEcanEffectiveConfigInput = {
  /** When true, persisted host settings win over env for overlapping keys. */
  hostSettingsEnabled: boolean;
  host: EcanHostSettings;
  env: EcanHostSettings;
  /** Already-resolved policy object (host resolves presets / catalog forks). */
  assurancePolicy: AssurancePolicy;
  /** Source for assuranceProfile field when host supplied policy vs env. */
  assuranceProfileSource?: EcanConfigSource;
};

function pick<T>(
  hostOn: boolean,
  hostVal: T | undefined,
  envVal: T | undefined,
  fallback: T,
): { value: T; source: EcanConfigSource } {
  if (hostOn && hostVal !== undefined && hostVal !== null) {
    return { value: hostVal, source: "host" };
  }
  if (envVal !== undefined && envVal !== null) {
    return { value: envVal, source: "env" };
  }
  if (!hostOn && hostVal !== undefined && hostVal !== null) {
    return { value: hostVal, source: "host" };
  }
  return { value: fallback, source: hostOn ? "host" : "env" };
}

/**
 * Merge env bootstrap + persisted host settings into {@link EcanEffectiveConfig}.
 * Hosts resolve `assurancePolicy` first, then call this for the remaining fields.
 */
export function mergeEcanEffectiveConfig(
  input: MergeEcanEffectiveConfigInput,
): EcanEffectiveConfig {
  const host = input.host;
  const env = input.env;
  const hostOn = input.hostSettingsEnabled === true;

  const ecanReference = pick(hostOn, host.ecanReference, env.ecanReference, hostOn);
  const compactCompiler = pick(hostOn, host.compactCompiler, env.compactCompiler, false);
  const ncpBenchmarkMode = pick(
    hostOn,
    host.ncpBenchmarkMode,
    env.ncpBenchmarkMode,
    false,
  );
  const chatPromptDebug = pick(hostOn, host.chatPromptDebug, env.chatPromptDebug, false);
  const toolResultOffload = pick(
    hostOn,
    host.toolResultOffload,
    env.toolResultOffload,
    "hybrid" as EcanToolResultOffloadMode,
  );
  const defaultNcpBenchArm = hostOn
    ? (host.defaultNcpBenchArm ?? env.defaultNcpBenchArm ?? null)
    : (env.defaultNcpBenchArm ?? host.defaultNcpBenchArm ?? null);

  const assuranceProfileSource: EcanConfigSource =
    input.assuranceProfileSource ??
    (host.assurancePolicy || host.assuranceProfile ? "host" : "env");

  return EcanEffectiveConfigSchema.parse({
    hostSettingsEnabled: hostOn,
    ecanReference: ecanReference.value,
    compactCompiler: compactCompiler.value,
    assuranceProfile: input.assurancePolicy.id,
    assurancePolicy: input.assurancePolicy,
    ncpBenchmarkMode: ncpBenchmarkMode.value,
    defaultNcpBenchArm,
    chatApplyDefaultBenchArm: host.chatApplyDefaultBenchArm === true,
    chatPromptDebug: chatPromptDebug.value,
    toolResultOffload: toolResultOffload.value,
    sources: {
      ecanReference: ecanReference.source,
      compactCompiler: compactCompiler.source,
      assuranceProfile: assuranceProfileSource,
      ncpBenchmarkMode: ncpBenchmarkMode.source,
      chatPromptDebug: chatPromptDebug.source,
      toolResultOffload: toolResultOffload.source,
    },
  });
}
