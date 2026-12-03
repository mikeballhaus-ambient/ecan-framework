import { describe, expect, it } from "vitest";
import {
  buildToolRequestActionHint,
  buildToolResultActionHint,
} from "./tool-action-hint.js";

describe("buildToolRequestActionHint", () => {
  it("formats filesystem read paths", () => {
    expect(
      buildToolRequestActionHint(
        "read_text_file",
        JSON.stringify({ path: "data/foo/bar.ts" }),
      ),
    ).toBe("read data/foo/bar.ts");
  });

  it("formats todo_remove cancel all", () => {
    expect(
      buildToolRequestActionHint(
        "todo_remove",
        JSON.stringify({ sessionId: "00000000-0000-4000-8000-000000000001", cancelAllOpen: true }),
      ),
    ).toBe("cancel all open todos");
  });
});

describe("buildToolResultActionHint", () => {
  it("prefers args for write hints", () => {
    expect(
      buildToolResultActionHint({
        toolName: "write_text_file",
        toolArgs: {
          path: "src/app.ts",
          content: "a\nb\nc\n",
        },
      }),
    ).toBe("wrote src/app.ts (4 lines)");
  });
});