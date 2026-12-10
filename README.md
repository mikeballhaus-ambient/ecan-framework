# ECAN

**Externalized Cognition Attention Network** — framework packages and specification.

ECAN is the method. First-class open reference implementations that consume these packages:

| Reference app | Role |
|---------------|------|
| **[Big Brain](https://github.com/mikeballhaus-ambient/big-brain)** | Chat + RAG + Grow (Acquire → Ingest → Train) companion |
| **[THE-LAB](https://github.com/mikeballhaus-ambient/THE-LAB)** | Agentic workspace — Laboratory + Sidecar, personas, MCP, app platform |
| **_null-void_** | Official ECAN **reference test harness** (eval console; `ToolRegistry` + `invokeRegisteredTool`; mirrors `vendor/ecan-*` via `ecan:sync`) |

| Package | npm | Role |
|---------|-----|------|
| [`@ecan-framework/core`](packages/ecan-core/) | [npm](https://www.npmjs.com/package/@ecan-framework/core) | Pure types, OWM projection, digests, NCP helpers |
| [`@ecan-framework/node`](packages/ecan-node/) | [npm](https://www.npmjs.com/package/@ecan-framework/node) | SQLite OWM stores, audits, catalog signing |

**npm scope:** [`@ecan-framework`](https://www.npmjs.com/org/ecan-framework) · current release train **`0.2.0`** (see `packages/ecan-core/package.json`)  
**GitHub:** https://github.com/mikeballhaus-ambient/ecan-framework  

### Packaging

This monorepo root `package.json` is named **`ecan`** (private workspace). **Consumers install only** [`@ecan-framework/core`](packages/ecan-core/) and [`@ecan-framework/node`](packages/ecan-node/) — not `ecan` or folder names `ecan-core` / `ecan-node` as npm packages.
**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

- **Software** (`@ecan-framework/*`): [Apache-2.0](packages/ecan-core/LICENSE)
- **Specification** (`design/ecan/`): [CC BY 4.0](design/ecan/LICENSE.md)

## Install (consumers)

```bash
npm install @ecan-framework/core @ecan-framework/node
```

### Host apps

- Bump `@ecan-framework/core` and `@ecan-framework/node` to the published semver (e.g. `^0.2.0`).
- Persisted overrides: `EcanHostSettings`; effective config `hostSettingsEnabled`; merge source `"host"`.
- Prefer full `assurancePolicy` documents over bare `assuranceProfile` strings.
- OWM host contract: [`packages/ecan-core/docs/owm-projection.md`](packages/ecan-core/docs/owm-projection.md).

See package CHANGELOGs for migration notes.

## Develop (this repo)

```bash
npm install
npm run build
npm test
```

### Publish (maintainers)

1. Fold `CHANGELOG.md` Unreleased → version section; bump `packages/ecan-core` and `packages/ecan-node` `package.json`.
2. `npm run build && npm test`
3. Git commit + **push GitHub** (`ecan-framework`) before npm.
4. Optional tag `v0.2.x` aligned with package versions.
5. `npm publish` from each package workspace (`@ecan-framework/core`, then `@ecan-framework/node`).

Reference harness [_null-void_](https://github.com/mikeballhaus-ambient/_null-void_) may pin semver and drop `vendor/ecan-*` after npm cutover.

To try unpublished changes in a sibling Big Brain checkout, temporarily point deps at `file:../ecan/packages/ecan-core` / `ecan-node` (or `npm link`), then switch back to semver before release.

Composable assurance (host example):

```ts
import { assurancePresets, defineAssurancePolicy } from "@ecan-framework/core";

const policy = defineAssurancePolicy(assurancePresets.highAssurance, {
  id: "high-assurance-spawn",
  zeroSpawn: false,
});
```