import type { AssurancePolicy, OwmTodoStatus } from "@ecan-framework/core";
import { listOwmTodos, mutateOwmTodos } from "./owm-todo-store.js";
import { ensureOwmP3Schema } from "./owm-store.js";

export type ForeignTodoItem = {
  id: string;
  content?: string;
  title?: string;
  status: string;
};

export type SyncOwmTodosFromForeignListInput = {
  sessionId: string;
  agentScope: string;
  items: ForeignTodoItem[];
  /** Prefix stored in OWM detail, e.g. `voidTodoId=`. */
  idMarker: string;
  mapStatus: (foreignStatus: string) => OwmTodoStatus;
  assuranceProfile: AssurancePolicy | string;
  turnIndex?: number;
  /** Host-owned id map (foreignId → owmUuid). Mutated in place. */
  idMap: Map<string, string>;
};

export type SyncOwmTodosFromForeignListResult =
  | { ok: true; changed: boolean }
  | { ok: false; reason: string };

function parseForeignId(detail: string | undefined, marker: string): string | undefined {
  if (!detail?.startsWith(marker)) return undefined;
  const id = detail.slice(marker.length).trim();
  return id || undefined;
}

/**
 * Mirror a host-owned todo list into OWM todos (id-mapped, per agentScope).
 */
export function syncOwmTodosFromForeignList(
  input: SyncOwmTodosFromForeignListInput,
): SyncOwmTodosFromForeignListResult {
  try {
    ensureOwmP3Schema();
    const agentScope = input.agentScope || "root";
    const map = input.idMap;
    const marker = input.idMarker;
    const owmForAgent = listOwmTodos(input.sessionId, agentScope);

    for (const row of owmForAgent) {
      const foreignId = parseForeignId(row.detail, marker);
      if (foreignId && !map.has(foreignId)) map.set(foreignId, row.id);
    }

    const foreignById = new Map(input.items.map((t) => [t.id, t]));
    const add: { title: string; detail?: string; agentScope: string }[] = [];
    const updates: { id: string; status: OwmTodoStatus }[] = [];
    const seenOwm = new Set<string>();

    for (const item of input.items) {
      const title = item.content || item.title || item.id;
      const status = input.mapStatus(item.status);
      const existingOwmId = map.get(item.id);
      const existingRow = existingOwmId
        ? owmForAgent.find((t) => t.id === existingOwmId)
        : undefined;

      if (existingRow) {
        seenOwm.add(existingRow.id);
        if (existingRow.title !== title) {
          updates.push({ id: existingRow.id, status: "cancelled" });
          map.delete(item.id);
          add.push({
            title,
            detail: `${marker}${item.id}`,
            agentScope,
          });
        } else if (existingRow.status !== status) {
          updates.push({ id: existingRow.id, status });
        }
      } else {
        add.push({
          title,
          detail: `${marker}${item.id}`,
          agentScope,
        });
      }
    }

    for (const row of owmForAgent) {
      if (seenOwm.has(row.id)) continue;
      const foreignId = parseForeignId(row.detail, marker);
      if (foreignId && foreignById.has(foreignId)) continue;
      if (row.status !== "cancelled" && row.status !== "done") {
        updates.push({ id: row.id, status: "cancelled" });
      }
      if (foreignId) map.delete(foreignId);
    }

    if (add.length === 0 && updates.length === 0) {
      return { ok: true, changed: false };
    }

    const result = mutateOwmTodos({
      sessionId: input.sessionId,
      agentScope,
      turnIndex: input.turnIndex,
      assuranceProfile: input.assuranceProfile,
      body: {
        provenance: "tool",
        add: add.length ? add : undefined,
        updates: updates.length ? updates : undefined,
      },
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    for (const row of result.todos) {
      if ((row.agentScope ?? "companion") !== agentScope) continue;
      const foreignId = parseForeignId(row.detail, marker);
      if (foreignId) map.set(foreignId, row.id);
    }

    const afterAddUpdates: { id: string; status: OwmTodoStatus }[] = [];
    for (const item of input.items) {
      const want = input.mapStatus(item.status);
      if (want === "pending") continue;
      const owmId = map.get(item.id);
      if (!owmId) continue;
      const row = result.todos.find((t) => t.id === owmId);
      if (row && row.status !== want) {
        afterAddUpdates.push({ id: owmId, status: want });
      }
    }
    if (afterAddUpdates.length > 0) {
      const statusResult = mutateOwmTodos({
        sessionId: input.sessionId,
        agentScope,
        turnIndex: input.turnIndex,
        assuranceProfile: input.assuranceProfile,
        body: { provenance: "tool", updates: afterAddUpdates },
      });
      if (!statusResult.ok) {
        return { ok: false, reason: statusResult.reason };
      }
    }

    return { ok: true, changed: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: message };
  }
}
