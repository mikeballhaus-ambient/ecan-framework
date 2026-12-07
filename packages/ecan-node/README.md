# `@ecan-framework/node`

Node.js adapters for ECAN: SQLite OWM stores, turn metrics, tool/MCP argument audits, competence-catalog signing.

Depends on `@ecan-framework/core` + `better-sqlite3`. Host apps call `configureEcanSqlite(getDb)` after opening the database (or `createOwmStoreApi(getDb)` for a DI-friendly binding).

**0.2.0:** P4 / OWM audits accept `AssurancePolicy` documents (legacy profile strings still expand). Optional `toolSurface` on MCP arg audit for host tool families.

**Author:** Michael Ballhaus (`mike@ambienttechnologygroup.com`) · **Ambient Technology Group**  
**Company:** [ambienttechnologygroup.com](https://ambienttechnologygroup.com/)
**Homepage / DOI:** [10.5281/zenodo.24703888](https://doi.org/10.5281/zenodo.24703888)

## License

Copyright © 2026 Michael Ballhaus, Ambient Technology Group.

This **software** package is licensed under the [Apache License 2.0](./LICENSE) (see also [`NOTICE`](./NOTICE)).

The ECAN **framework specification** is separately licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — see [`../../design/ecan/LICENSE.md`](../../design/ecan/LICENSE.md).
