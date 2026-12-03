import { describe, expect, it } from "vitest";
import {
  buildToolResultDigest,
  classifyToolResultOffload,
} from "./tool-result-compact.js";
import {
  buildToolResultPointerPayload,
  formatToolResultPointerMessage,
} from "./tool-result-offload.js";

describe("classifyToolResultOffload", () => {
  it("marks session todos stateful and filesystem opaque", () => {
    expect(classifyToolResultOffload("todo_list")).toBe("stateful");
    expect(classifyToolResultOffload("Session_todos__todo_set_status")).toBe(
      "stateful",
    );
    expect(classifyToolResultOffload("read_text_file")).toBe("opaque");
    expect(classifyToolResultOffload("filesystem__write_file")).toBe("opaque");
  });
});

describe("buildToolResultDigest", () => {
  it("keeps full todo UUIDs from todo_list JSON", () => {
    const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const digest = buildToolResultDigest(
      "todo_list",
      JSON.stringify({
        sessionId: "00000000-0000-4000-8000-000000000001",
        todos: [{ id, title: "Buy milk", status: "pending" }],
      }),
    );
    expect(digest?.todos?.[0]?.id).toBe(id);
    expect(digest?.sessionId).toBe("00000000-0000-4000-8000-000000000001");
  });

  it("returns undefined for opaque tools", () => {
    expect(
      buildToolResultDigest("read_text_file", "file contents here"),
    ).toBeUndefined();
  });
});

describe("pointer + digest payload", () => {
  it("serializes offloadClass and digest on stateful pointers", () => {
    const digest = buildToolResultDigest(
      "todo_list",
      JSON.stringify({
        todos: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            title: "A",
            status: "pending",
          },
        ],
      }),
    );
    const msg = formatToolResultPointerMessage(
      buildToolResultPointerPayload({
        ledgerEventId: "22222222-2222-4222-8222-222222222222",
        toolName: "todo_list",
        ok: true,
        byteLen: 900,
        actionHint: "listed todos",
        offloadClass: "stateful",
        digest,
      }),
    );
    const parsed = JSON.parse(msg) as {
      offloadClass: string;
      digest: { todos: { id: string }[] };
    };
    expect(parsed.offloadClass).toBe("stateful");
    expect(parsed.digest.todos[0]!.id).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });
});
