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

**npm scope:** [`@ecan-framework`](https://www.npmjs.com/org/ecan-framework) · current release **`0.1.0`**  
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

Reference apps depend on `^0.1.0` from the registry — see Big Brain [`plans/ecan-package-segregation.md`](https://github.com/mikeballhaus-ambient/big-brain/blob/main/plans/ecan-package-segregation.md) and THE-LAB [`docs/platform/ecan-mapping.md`](https://github.com/mikeballhaus-ambient/THE-LAB/blob/Mick/docs/platform/ecan-mapping.md).

## Develop (this repo)

```bash
npm install
npm run build
```

To try unpublished changes in a sibling Big Brain checkout, temporarily point deps at `file:../ecan/packages/ecan-core` / `ecan-node` (or `npm link`), then switch back to semver before release.