import { describe, expect, it } from "vitest";
import {
  createToolRegistry,
  registerTool,
  getRegisteredTool,
  buildDigestForTool,
  digestSummaryForTool,
  invokeRegisteredTool,
} from "./tool-registry.js";
import { formatDigestSummary } from "./digest-summary.js";
import { formatEcanRefusal } from "./ecan-refusal.js";
import {
  projectMessagesForOwm,
  extractLastToolTurn,
} from "./project-messages-owm.js";
import { createEcanRuntime } from "./ecan-runtime.js";
import { OWM_CURRENT_USER_DIVIDER } from "./owm-projection-budget.js";

describe("tool registry", () => {
  it("strips server__ prefix on lookup", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "list_dir",
      buildDigest: () => ({ ok: true, path: "src" }),
      digestSummary: () => "list_dir ok",
    });
    expect(getRegisteredTool(reg, "fs__list_dir")?.name).toBe("list_dir");
  });

  it("buildDigestForTool uses registry buildDigest", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "read_file",
      buildDigest: (body) => ({ ok: true, custom: body.marker }),
      digestSummary: () => "read_file ok",
    });
    const d = buildDigestForTool(
      reg,
      "read_file",
      JSON.stringify({ ok: true, path: "/a", marker: "x" }),
    );
    expect(d).toEqual({ ok: true, custom: "x" });
  });

  it("genericJsonDigest does not inline long string fields", () => {
    const reg = createToolRegistry();
    const long = "x".repeat(500);
    const d = buildDigestForTool(
      reg,
      "unregistered_tool",
      JSON.stringify({ ok: true, text: long }),
    );
    expect(String(d?.preview)).toMatch(/len=500/);
    expect(String(d?.preview)).not.toContain(long);
  });

  it("invokeRegisteredTool throws when missing", async () => {
    const reg = createToolRegistry();
    await expect(invokeRegisteredTool(reg, "nope", {})).rejects.toThrow(
      /tool_not_registered/,
    );
  });

  it("invokeRegisteredTool runs registered invoke", async () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "echo",
      invoke: (args) => JSON.stringify({ ok: true, echo: args.x }),
      buildDigest: (body) => ({ ok: body.ok !== false }),
      digestSummary: () => "echo ok",
    });
    const out = await invokeRegisteredTool(reg, "echo", { x: 1 });
    expect(JSON.parse(out)).toEqual({ ok: true, echo: 1 });
  });

  it("registerTool throws when invoke lacks buildDigest and digestSummary", () => {
    const reg = createToolRegistry();
    expect(() =>
      registerTool(reg, {
        name: "read_text_file",
        invoke: async () => "{}",
      }),
    ).toThrow(/ecan_tool_registration_missing_digest_handlers/);
    expect(() =>
      registerTool(reg, {
        name: "read_text_file",
        invoke: async () => "{}",
      }),
    ).toThrow(/read_text_file/);
    expect(() =>
      registerTool(reg, {
        name: "read_text_file",
        invoke: async () => "{}",
      }),
    ).toThrow(/tool-registry\.md/);
  });

  it("registerTool accepts invoke with buildDigest and digestSummary", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "read_text_file",
      invoke: async () => JSON.stringify({ ok: true, path: "a.txt" }),
      buildDigest: (body) => ({ ok: body.ok !== false, path: String(body.path ?? "") }),
      digestSummary: (d) => `read_text_file @${d.path ?? ""}`,
    });
    expect(getRegisteredTool(reg, "read_text_file")?.name).toBe("read_text_file");
  });

  it("digestSummaryForTool uses registry override", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "t",
      buildDigest: () => ({ ok: true }),
      digestSummary: () => "CUSTOM",
    });
    expect(digestSummaryForTool(reg, "t", { ok: true })).toBe("CUSTOM");
  });

  it("createEcanRuntime wires registry digests", () => {
    const reg = createToolRegistry();
    registerTool(reg, {
      name: "special",
      buildDigest: () => ({ ok: true, note: "from-reg" }),
      digestSummary: () => "special ok",
      classifyOffload: "inline",
    });
    const rt = createEcanRuntime({ registry: reg });
    expect(rt.registry).toBe(reg);
    expect(rt.tools.classifyOffload("special")).toBe("inline");
    expect(rt.tools.buildDigest?.("special", "{}")?.note).toBe("from-reg");
  });
});

describe("formatDigestSummary", () => {
  it("formats entry digests", () => {
    const s = formatDigestSummary("list_dir", {
      ok: true,
      path: "src",
      entryCount: 2,
      entries: [{ path: "a.ts" }, { path: "b.ts" }],
    });
    expect(s).toContain("list_dir");
    expect(s).toContain("n=2");
  });

  it("does not inline full contentPreview (host must supply digestSummary)", () => {
    const long = `HEAD ${"x".repeat(500)} TAIL`;
    const s = formatDigestSummary("read_text_file", {
      ok: true,
      path: "secrets.txt",
      contentPreview: long,
    });
    expect(s).toContain("@secrets.txt");
    expect(s).toContain("offloaded");
    expect(s).not.toContain("HEAD");
    expect(s).not.toContain("TAIL");
  });
});

describe("formatEcanRefusal", () => {
  it("returns JSON refuse payload", () => {
    const raw = formatEcanRefusal({
      allowed: false,
      reason: "path outside sandbox",
      code: "path_denied",
    });
    const j = JSON.parse(raw);
    expect(j.ok).toBe(false);
    expect(j.error).toBe("ecan_refused");
    expect(j.code).toBe("path_denied");
    expect(j.reason).toContain("sandbox");
  });
});

describe("projectMessagesForOwm", () => {
  it("assembles steering + block + last user and preserves last tool turn", () => {
    const messages = [
      { role: "system", content: "sys" },
      { role: "user", content: "first" },
      {
        role: "assistant",
        content: "",
        tool_calls: [{ id: "1", type: "function", function: { name: "t", arguments: "{}" } }],
      },
      { role: "tool", content: '{"ok":true}', tool_call_id: "1", name: "t" },
      { role: "user", content: "latest ask" },
      {
        role: "assistant",
        content: "",
        tool_calls: [{ id: "2", type: "function", function: { name: "t2", arguments: "{}" } }],
      },
      { role: "tool", content: '{"ok":true,"v":2}', tool_call_id: "2", name: "t2" },
    ];
    const r = projectMessagesForOwm({
      messages,
      steeringParts: ["CHECKLIST"],
      projectionBlock: "OWM BLOCK",
      preserveLastToolTurn: true,
    });
    expect(r.lastUser).toBe("latest ask");
    expect(r.messages[0]?.role).toBe("system");
    expect(r.messages[1]?.role).toBe("user");
    const user = String(r.messages[1]?.content ?? "");
    expect(user).toContain("CHECKLIST");
    expect(user).toContain("OWM BLOCK");
    expect(user).toContain(OWM_CURRENT_USER_DIVIDER.trim());
    expect(user).not.toContain("Task brief (fixed reference for this agent scope");
    expect(user.endsWith("latest ask")).toBe(true);
    expect(r.messages.some((m) => m.role === "tool")).toBe(true);
    const turn = extractLastToolTurn(messages.filter((m) => m.role !== "system"));
    expect(turn).toHaveLength(2);
  });

  it("automated interaction uses task-brief divider not Current user message", () => {
    const r = projectMessagesForOwm({
      messages: [
        { role: "system", content: "sys" },
        { role: "user", content: "Fixed pack brief" },
      ],
      projectionBlock: "OWM BLOCK",
      agentInteractionType: "automated",
      preserveLastToolTurn: false,
    });
    const user = String(r.messages.find((m) => m.role === "user")?.content ?? "");
    expect(user).toContain(
      "Task brief (fixed reference for this agent scope — not a new request; items may already be [done]",
    );
    expect(user).not.toContain("Current user message");
    expect(user).toContain("Fixed pack brief");
  });

  it("automated afterLastToolTurn is a trailing user after last tool turn", () => {
    const r = projectMessagesForOwm({
      messages: [
        { role: "system", content: "sys" },
        { role: "user", content: "Fixed pack brief" },
        {
          role: "assistant",
          content: "",
          tool_calls: [
            { id: "1", type: "function", function: { name: "t", arguments: "{}" } },
          ],
        },
        { role: "tool", content: '{"ok":true}', tool_call_id: "1", name: "t" },
      ],
      projectionBlock: "OWM BLOCK",
      agentInteractionType: "automated",
      afterLastToolTurn:
        "• Session status (1 total, 0 open, 1 closed):\n\n**You now have the latest status**",
      preserveLastToolTurn: true,
    });
    const roles = r.messages.map((m) => m.role);
    expect(roles).toEqual(["system", "user", "assistant", "tool", "user"]);
    const brief = String(r.messages[1]?.content ?? "");
    expect(brief).toContain("Fixed pack brief");
    expect(brief).not.toContain("• Session status");
    expect(brief).not.toContain("You now have the latest status");
    const trailing = String(r.messages[4]?.content ?? "");
    expect(trailing).toContain("• Session status");
    expect(trailing).toContain("You now have the latest status");
  });

  it("chat ignores afterLastToolTurn", () => {
    const r = projectMessagesForOwm({
      messages: [
        { role: "system", content: "sys" },
        { role: "user", content: "live ask" },
        {
          role: "assistant",
          content: "",
          tool_calls: [
            { id: "1", type: "function", function: { name: "t", arguments: "{}" } },
          ],
        },
        { role: "tool", content: '{"ok":true}', tool_call_id: "1", name: "t" },
      ],
      projectionBlock: "OWM BLOCK",
      agentInteractionType: "chat",
      afterLastToolTurn: "• Session status should not appear",
      preserveLastToolTurn: true,
    });
    expect(r.messages.map((m) => m.role)).toEqual([
      "system",
      "user",
      "assistant",
      "tool",
    ]);
    expect(
      r.messages.some((m) =>
        String(m.content ?? "").includes("Session status should not appear"),
      ),
    ).toBe(false);
  });

  it("automated finalTrailingUser is last after afterLastToolTurn", () => {
    const r = projectMessagesForOwm({
      messages: [
        { role: "system", content: "sys" },
        { role: "user", content: "Fixed pack brief" },
        {
          role: "assistant",
          content: "",
          tool_calls: [
            { id: "1", type: "function", function: { name: "t", arguments: "{}" } },
          ],
        },
        { role: "tool", content: '{"ok":true}', tool_call_id: "1", name: "t" },
      ],
      projectionBlock: "OWM BLOCK",
      agentInteractionType: "automated",
      afterLastToolTurn: "• Session status",
      finalTrailingUser: "**Critical: spawn budget exhausted** — move on.",
      preserveLastToolTurn: true,
    });
    expect(r.messages.map((m) => m.role)).toEqual([
      "system",
      "user",
      "assistant",
      "tool",
      "user",
      "user",
    ]);
    expect(String(r.messages[4]?.content ?? "")).toContain("• Session status");
    expect(String(r.messages[5]?.content ?? "")).toContain(
      "**Critical: spawn budget exhausted**",
    );
  });

  it("chat still appends finalTrailingUser", () => {
    const r = projectMessagesForOwm({
      messages: [
        { role: "system", content: "sys" },
        { role: "user", content: "live ask" },
        {
          role: "assistant",
          content: "",
          tool_calls: [
            { id: "1", type: "function", function: { name: "t", arguments: "{}" } },
          ],
        },
        { role: "tool", content: '{"ok":true}', tool_call_id: "1", name: "t" },
      ],
      projectionBlock: "OWM BLOCK",
      agentInteractionType: "chat",
      afterLastToolTurn: "ignored status",
      finalTrailingUser: "**Critical: child finished with failure / turn budget**",
      preserveLastToolTurn: true,
    });
    expect(r.messages.map((m) => m.role)).toEqual([
      "system",
      "user",
      "assistant",
      "tool",
      "user",
    ]);
    expect(String(r.messages[4]?.content ?? "")).toContain("**Critical:");
    expect(
      r.messages.some((m) => String(m.content ?? "").includes("ignored status")),
    ).toBe(false);
  });
});