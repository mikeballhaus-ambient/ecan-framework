# ECAN

**Externalized Cognition Attention Network** — framework packages and specification.

ECAN is the method. First-class open reference implementations that consume these packages:

| Reference app | Role |
|---------------|------|
| **[Big Brain](https://github.com/mikeballhaus-ambient/big-brain)** | Chat + RAG + Grow (Acquire → Ingest → Train) companion |
| **[THE-LAB](https://github.com/mikeballhaus-ambient/THE-LAB)** | Agentic workspace — Laboratory + Sidecar, personas, MCP, app platform |

| Package | npm | Role |
|---------|-----|------|
| [`@ecan-framework/core`](packages/ecan-core/) | [npm](https://www.npmjs.com/package/@ecan-framework/core) | Pure types, OWM projection, digests, NCP helpers |
| [`@ecan-framework/node`](packages/ecan-node/) | [npm](https://www.npmjs.com/package/@ecan-framework/node) | SQLite OWM stores, audits, catalog signing |

**npm scope:** [`@ecan-framework`](https://www.npmjs.com/org/ecan-framework) · current release train **`0.2.0`** (AssurancePolicy / ports)  
**GitHub:** https://github.com/mikeballhaus-ambient/ecan-framework  
**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

- **Software** (`@ecan-framework/*`): [Apache-2.0](packages/ecan-core/LICENSE)
- **Specification** (`design/ecan/`): [CC BY 4.0](design/ecan/LICENSE.md)

## Install (consumers)

```bash
npm install @ecan-framework/core @ecan-framework/node
```

### Consumers (after 0.2.0 publish)

| Consumer | Follow-up |
|----------|-----------|
| **Big Brain** | Bump `@ecan-framework/*` to `^0.2.0`; migrate lab settings from bare `assuranceProfile` to `AssurancePolicy` / `defineAssurancePolicy` where spawn+strict memory is needed. |
| **THE-LAB** | Same version bump; wire policy document or preset+overrides through platform ECAN mapping. |
| **_null-void_** | Lab mirror via `ecan:sync` from this tree; optionally also track npm semver for non-lab installs. Put the void repo on GitHub so consumer links are shareable. |

See package CHANGELOGs for migration notes. Mapping docs: Big Brain [`plans/ecan-package-segregation.md`](https://github.com/mikeballhaus-ambient/big-brain/blob/main/plans/ecan-package-segregation.md), THE-LAB [`docs/platform/ecan-mapping.md`](https://github.com/mikeballhaus-ambient/THE-LAB/blob/Mick/docs/platform/ecan-mapping.md).

## Develop (this repo)

```bash
npm install
npm run build
npm test
```

To try unpublished changes in a sibling Big Brain checkout, temporarily point deps at `file:../ecan/packages/ecan-core` / `ecan-node` (or `npm link`), then switch back to semver before release.

Composable assurance (host example):

```ts
import { assurancePresets, defineAssurancePolicy } from "@ecan-framework/core";

const policy = defineAssurancePolicy(assurancePresets.highAssurance, {
  id: "high-assurance-spawn",
  zeroSpawn: false,
});
```