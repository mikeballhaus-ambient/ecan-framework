# `@ecan-framework/core`

Pure ECAN framework primitives: Zod schemas, OWM projection helpers, tool-result digests/pointers, NCP judge parsing, and chat indicator math.

**0.2.0 — composable assurance:** use `assurancePresets` + `defineAssurancePolicy` / `resolveAssurancePolicy` instead of branching on profile name. Inject host tool naming via `ToolSurfaceAdapter` / `createEcanRuntime`. Prefer a full `assurancePolicy` document in lab settings; `assuranceProfile` string remains as a deprecated expand-to-preset.

**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**Homepage / DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

## License

Copyright © 2026 Michael Ballhaus, Ambient Technology Group.

This **software** package is licensed under the [Apache License 2.0](./LICENSE) (see also [`NOTICE`](./NOTICE)).

The ECAN **framework specification** is separately licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — see [`../../design/ecan/LICENSE.md`](../../design/ecan/LICENSE.md).
