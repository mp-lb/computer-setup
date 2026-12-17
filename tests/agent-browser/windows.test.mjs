import test from "node:test";
import assert from "node:assert/strict";
import { layout, inventory, sessions, signature, closeSessions } from "../../artifacts/agent-browser/app/extension/windows.mjs";

test("cleanup keeps the sidebar and a blank window, even with legacy groups", async () => {
  const url = "chrome-extension://example/windows.html";
  const tabs = [
    { id: 1, windowId: 1, url },
    { id: 2, windowId: 2, pinned: true, url: url + "#abcd&Chat%20%26%20notes" },
    { id: 3, windowId: 2 }, { id: 4, windowId: 3 }, { id: 5, windowId: 4, groupId: 7 },
  ].map(t => ({ groupId: -1, ...t }));
  const removed = [];
  globalThis.chrome = {
    runtime: { getURL: path => "chrome-extension://example/" + path },
    tabGroups: { query: async () => [{ id: 7, windowId: 4, title: "old" }] },
    tabs: {
      query: async () => tabs,
      create: async ({ windowId }) => tabs.push({ windowId, id: 6 }),
      ungroup: async ids => assert.deepEqual(ids, [5]),
      remove: async ids => removed.push(...ids),
    },
  };
  const state = await inventory();
  const rows = sessions(state);
  assert.equal(rows.length, 3);
  const chat = rows.find(g => g.name === "abcd");
  assert.equal(chat.label, "Chat & notes");
  assert.notEqual(signature(chat), signature({ ...chat, tabs: [] }));
  assert.equal(await closeSessions(rows, state.panel), 3);
  assert.deepEqual(tabs.filter(t => !removed.includes(t.id)).map(t => t.id), [1, 6]);
});

test("window layout reserves a narrow sidebar independent of restored popup size", () => {
  const { side, content } = layout(1600, 900);
  assert.deepEqual(side, { left: 0, top: 0, width: 240, height: 900 });
  assert.deepEqual(content, { left: 240, top: 0, width: 1360, height: 900 });
});
