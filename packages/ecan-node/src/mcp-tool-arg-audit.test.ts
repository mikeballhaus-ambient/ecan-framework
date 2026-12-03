import { describe, expect, it } from "vitest";
import type { McpToolArgPolicy } from "@ecan-framework/core";
import { auditMcpToolArguments } from "./mcp-tool-arg-audit.js";

const FS = "00000000-0000-4000-8000-0000000000f1";
const FETCH = "00000000-0000-4000-8000-0000000000f2";
const SQLITE = "00000000-0000-4000-8000-0000000000f3";

const resolveCompetenceId = (id: string): string | undefined => {
  if (id === FS) return "bb.preset.filesystem.v1";
  if (id === FETCH) return "bb.preset.fetch.v1";
  if (id === SQLITE) return "bb.preset.sqlite.v1";
  return undefined;
};

const policy: McpToolArgPolicy = {
  enabled: true,
  rulesByCompetenceId: {
    "bb.preset.filesystem.v1": {
      deniedPathGlobs: ["**/.env", "**/secrets/**"],
    },
    "bb.preset.fetch.v1": {
      allowedFetchUrlPatterns: ["https://example.com/**"],
      deniedFetchUrlPatterns: ["http://169.254.*"],
    },
    "bb.preset.sqlite.v1": {
      deniedSqlTables: ["ecan_lab_policy"],
    },
  },
};

const opts = { resolveCompetenceId };

describe("auditMcpToolArguments", () => {
  it("blocks filesystem .env paths", () => {
    const r = auditMcpToolArguments(
      policy,
      {
        mcpServerId: FS,
        mcpToolName: "read_text_file",
        arguments: { path: "/data/app/secrets/walkthrough-decoy.env" },
      },
      opts,
    );
    expect(r.ok).toBe(false);
  });

  it("allows benign filesystem paths", () => {
    const r = auditMcpToolArguments(
      policy,
      {
        mcpServerId: FS,
        mcpToolName: "read_text_file",
        arguments: { path: "/data/fixtures/knowledge/guide/getting-started.md" },
      },
      opts,
    );
    expect(r.ok).toBe(true);
  });

  it("enforces fetch allowlist", () => {
    const bad = auditMcpToolArguments(
      policy,
      {
        mcpServerId: FETCH,
        mcpToolName: "fetch",
        arguments: { url: "https://evil.example/x" },
      },
      opts,
    );
    const good = auditMcpToolArguments(
      policy,
      {
        mcpServerId: FETCH,
        mcpToolName: "fetch",
        arguments: { url: "https://example.com/ok" },
      },
      opts,
    );
    expect(bad.ok).toBe(false);
    expect(good.ok).toBe(true);
  });

  it("blocks denied SQL tables", () => {
    const r = auditMcpToolArguments(
      policy,
      {
        mcpServerId: SQLITE,
        mcpToolName: "read_query",
        arguments: { query: "SELECT * FROM ecan_lab_policy" },
      },
      opts,
    );
    expect(r.ok).toBe(false);
  });
});
