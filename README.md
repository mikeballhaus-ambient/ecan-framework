# ECAN

**Externalized Cognition Attention Network** — framework packages and specification.

| Package | Role |
|---------|------|
| [`@ecan/core`](packages/ecan-core/) | Pure types, OWM projection, digests, NCP helpers |
| [`@ecan/node`](packages/ecan-node/) | SQLite OWM stores, audits, catalog signing |

**Author:** Michael Ballhaus (`mikeballhaus@hotmail.com`) · **Ambient Technology Group**  
**DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

- **Software** (`@ecan/*`): [Apache-2.0](packages/ecan-core/LICENSE)
- **Specification** (`design/ecan/`): [CC BY 4.0](design/ecan/LICENSE.md)

## Develop

```bash
npm install
npm run build
```

## Local consumers (before npm publish)

From a sibling **Big Brain** checkout (`../big-brain`):

```text
/workspaces/
  ecan/          ← this repo
  big-brain/     ← reference app; depends via file:../ecan/packages/...
```

See Big Brain [`plans/ecan-package-segregation.md`](../big-brain/plans/ecan-package-segregation.md) for the `file:` link workflow.
