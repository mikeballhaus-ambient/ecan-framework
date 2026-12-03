# ECAN

**Externalized Cognition Attention Network** — framework packages and specification.

| Package | Role |
|---------|------|
| [`@ecan-framework/core`](packages/ecan-core/) | Pure types, OWM projection, digests, NCP helpers |
| [`@ecan-framework/node`](packages/ecan-node/) | SQLite OWM stores, audits, catalog signing |

**npm scope:** [`@ecan-framework`](https://www.npmjs.com/org/ecan-framework)  
**Author:** Michael Ballhaus (`mikeballhaus@hotmail.com`) · **Ambient Technology Group**  
**DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

- **Software** (`@ecan-framework/*`): [Apache-2.0](packages/ecan-core/LICENSE)
- **Specification** (`design/ecan/`): [CC BY 4.0](design/ecan/LICENSE.md)

## Develop

```bash
npm install
npm run build
```

**Repository:** https://github.com/mikeballhaus-ambient/ecan-framework

## Local consumers (before npm publish)

From a sibling **Big Brain** checkout (`../big-brain`), depend via `file:../ecan/packages/...` until packages are published to npm.
