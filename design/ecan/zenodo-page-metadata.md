# Zenodo record — metadata field guide

Keep this in sync when you edit the live record or run `zenodo-new-version.sh` (via `zenodo-deposition-metadata.json`).

| Zenodo UI | API / JSON field | ECAN content |
|-----------|------------------|--------------|
| **Description** | `metadata.description` (HTML) | Technical abstract: SPINE, OWM, CCP, NCP-E, v1.1 assurance, CC BY |
| **Notes** | `metadata.notes` | Adopter elevator: npm packages + pattern; CCP + P4; NCP-E token-proxy; ~+35% / ~+50% reference-host savings; Big Brain + THE-LAB + _null-void_ + ecan-framework + ambienttechnologygroup.com |
| **Other** | `metadata.additional_descriptions[]` with `type.id: other` | `Correspondence: mike@ambienttechnologygroup.com` |
| **Repository URL** | Software / custom (UI) | Primary refs: big-brain · THE-LAB · _null-void_ · ecan-framework (see `related_identifiers` in JSON) |
| **Version** | `metadata.version` | Spec semver: `1.1`, `1.2`, … |
| **Affiliation** | `creators[].affiliation` | `Ambient Technology Group` |

**Edit published record** (metadata only): no new version needed for Notes, Other, Repository URL, or description tweaks.

**Scripted publish:** edit `zenodo-deposition-metadata.json` first, then `./export-pdf.sh` + `./zenodo-new-version.sh`.