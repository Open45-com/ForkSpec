import test from "node:test";
import assert from "node:assert/strict";
import { checkTitles } from "../src/checkTitles.js";

test("Graph confirms only visible records with matching site, ID, key and title", async () => {
  const links = Array.from({ length: 6 }, (_, i) => ({
    id: String(i + 1),
    key: "QA-" + (i + 1),
    title: "Title " + i,
  }));
  const checked = await checkTitles("site", links, async (query, { ids }) => {
    assert.match(query, /objects\(ids: \$ids\)/);
    assert.equal(ids.length, 5);
    const objects = ids.map((id, i) => ({
      id,
      data: { id, key: links[i].key, summary: links[i].title },
    }));
    objects[1].data.summary = "Stale";
    objects[2].data.key = "QA-100";
    objects[3].data.id = "ari:cloud:jira:other:issue/4";
    objects[4].data = null;
    return Response.json({ data: { objects } });
  });
  assert.deepEqual([...checked], ["QA-1"]);
});

test("No Graph credit for partial errors, denied access, invalid IDs or failed requests", async () => {
  const item = { id: "7", key: "QA-7", title: "Test" };
  const id = "ari:cloud:jira:site:issue/7";
  const data = {
    objects: [{ id, data: { id, key: item.key, summary: item.title } }],
  };
  for (const request of [
    async () => Response.json({ data, errors: [{ message: "Unavailable" }] }),
    async () => Response.json({ data }, { status: 403 }),
    async () => {
      throw Error("offline");
    },
  ])
    assert.equal((await checkTitles("site", [item], request)).size, 0);
  let calls = 0;
  await checkTitles("site", [{ ...item, id: "7/8" }], async () => {
    calls++;
  });
  assert.equal(calls, 0);
});
