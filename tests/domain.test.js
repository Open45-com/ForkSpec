import test from "node:test";
import assert from "node:assert/strict";
import {
  sample,
  compare,
  search,
  confirm,
  verified,
  parseThreshold,
} from "../domain.js";
import { jiraStore, sampleStory } from "../storage.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { parse, stringify } from "yaml";

const record = () =>
  confirm(sampleStory, sample(), 1, "abc", new Date().toISOString());
test("sample totals, eligibility and zero-fee control", () => {
  const s = sample();
  assert.deepEqual(
    compare(s).results.map((r) => r.total),
    [900, 950],
  );
  s.cart.shipping = 0;
  assert.equal(compare(s).delta, 0);
  assert.equal(compare(s).differs, true);
});
test("equal inputs and equivalent rules cannot be saved as splits", () => {
  const s = sample();
  s.cart.coupon = 0;
  assert.equal(compare(s).differs, false);
  assert.ok(search(s).cart);
  s.rules[1] = { ...s.rules[0] };
  assert.equal(search(s).cart, null);
  assert.throws(() =>
    confirm(sampleStory, s, 0, "id", new Date().toISOString()),
  );
});
test("exact boundary and members-only rules", () => {
  const s = sample();
  s.cart.subtotal = 1000;
  s.cart.coupon = 0;
  s.rules[1].inclusive = false;
  assert.deepEqual(
    compare(s).results.map((r) => r.eligible),
    [true, false],
  );
  s.cart.subtotal++;
  assert.equal(compare(s).differs, false);
  s.rules[0].membersOnly = true;
  assert.equal(compare(s).differs, true);
  s.cart.member = true;
  assert.equal(compare(s).differs, false);
});
test("independent exhaustive small-cart oracle for all 64 pairs and six thresholds", () => {
  const rule = (n) => ({
    timing: n & 1 ? "after" : "before",
    inclusive: !!(n & 2),
    membersOnly: !!(n & 4),
  });
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++)
      for (let t = 0; t <= 5; t++) {
        const s = {
          threshold: t,
          cart: { subtotal: 7, coupon: 3, member: true, shipping: 17 },
          rules: [rule(a), rule(b)],
        };
        let exists = false;
        for (let x = 0; x <= 8; x++)
          for (let y = 0; y <= x; y++)
            for (const member of [true, false]) {
              const fee = (n) =>
                (n & 4 && !member) || x - (n & 1 ? y : 0) < t + (n & 2 ? 0 : 1)
                  ? 17
                  : 0;
              const totals = [a, b].map((n) => x - y + fee(n));
              exists ||= totals[0] !== totals[1];
              assert.deepEqual(
                compare({
                  ...s,
                  cart: { subtotal: x, coupon: y, member, shipping: 17 },
                }).results.map((r) => r.total),
                totals,
              );
            }
        const hit = search(s);
        assert.equal(Boolean(hit.cart), exists);
        assert.ok(hit.checked <= 49);
        if (hit.cart) assert.ok(compare({ ...s, cart: hit.cart }).differs);
      }
});
test("unseen values, maximum, invalid and non-whole inputs", () => {
  const s = sample();
  s.threshold = 8247;
  s.cart = { subtotal: 8412, coupon: 166, shipping: 73, member: true };
  assert.deepEqual(
    compare(s).results.map((r) => r.total),
    [8246, 8319],
  );
  s.threshold = 999999;
  assert.equal(search(s).cart.subtotal, 999999);
  for (const coupon of [8413, -1, NaN, 0.1, "0", Infinity])
    assert.throws(() => compare({ ...s, cart: { ...s.cart, coupon } }));
});
test("extract only one explicit INR free-shipping amount", () => {
  assert.equal(parseThreshold("Free delivery from INR 12,345"), 12345);
  for (const text of [
    "Free shipping ₹5.50",
    "Shipping ₹5",
    "Free shipping ₹50 or ₹75",
    "Free delivery $10",
  ])
    assert.equal(parseThreshold(text), null);
});
test("Jira adapter scopes reads and writes to context, propagates permission errors", async () => {
  const requests = [],
    r = record();
  r.story.source = "jira";
  const store = await jiraStore({
    view: { getContext: async () => ({ extension: { issue: { id: "543" } } }) },
    requestJira: async (path, options) => {
      requests.push([path, options]);
      if (options) return { ok: false, status: 403 };
      return {
        ok: true,
        json: async () =>
          path.includes("?")
            ? { key: r.story.key, fields: r.story }
            : path.endsWith("properties")
              ? { keys: [{ key: "other" }, { key: "forkspec.v1.abc" }] }
              : { value: r },
      };
    },
  });
  assert.deepEqual(await store.list(), [r]);
  await assert.rejects(store.save(r), /403/);
  assert.equal(requests.length, 4);
  assert.equal(
    requests[3][0],
    "/rest/api/3/issue/543/properties/forkspec.v1.abc",
  );
  assert.equal(requests[3][1].method, "PUT");
  assert.deepEqual(JSON.parse(requests[3][1].body), r);
});
test("MCP stdio excludes proposals, corrupt totals and other issues", async () => {
  const r = record(),
    file = "tests/mcp-fixture.local.json";
  assert.equal(verified(r, "OTHER-1"), null);
  await writeFile(
    file,
    JSON.stringify([
      r,
      { ...r, status: "proposed" },
      { ...r, expected: { ...r.expected, total: 0 } },
      { ...r, story: { ...r.story, key: "X-2" } },
    ]),
  );
  const client = new Client({ name: "test", version: "1" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["mcp.js", file],
      }),
    );
    const response = await client.callTool({
      name: "get_confirmed_examples",
      arguments: { issueKey: "SHOP-142" },
    });
    const examples = JSON.parse(response.content[0].text);
    assert.equal(examples.length, 1);
    assert.equal(examples[0].source, "sample");
    assert.equal(examples[0].expected.total, 950);
    assert.equal(examples[0].confirmedRule.timing, "after");
  } finally {
    await client.close();
    await unlink(file);
  }
});
test("ForkSpec Rovo discovery metadata is exact and sits alongside the runtime", async () => {
  const { app, modules } = parse(
    await readFile("manifest.example.yml", "utf8"),
  );
  assert.deepEqual(app.rovo, {
    tag: "forkspec",
    description:
      "Compare shipping rules and retrieve confirmed Jira regression examples.",
    keywords: ["shipping", "checkout", "regression"],
  });
  assert.equal(app.runtime.name, "nodejs24.x");
  assert.ok(
    modules["rovo:agent"].some((agent) => agent.key === "forkspec-guide"),
  );
  assert.ok(
    modules["rovo:mcp"].some((server) =>
      server.tools.includes("confirmed-examples"),
    ),
  );
});
test("local Forge schema validates the template apart from separately tested app.rovo", async () => {
  const { validate } = await import("@forge/manifest");
  // @forge/manifest 13.11.0 predates app.rovo. Only the temporary schema fixture omits it.
  const template = parse(await readFile("manifest.example.yml", "utf8"));
  delete template.app.rovo;
  const fixture = "manifest." + crypto.randomUUID() + ".test.yml";
  await writeFile(fixture, stringify(template), { flag: "wx" });
  try {
    const report = await validate(false, fixture);
    assert.equal(report.success, true, JSON.stringify(report.errors));
  } finally {
    await unlink(fixture);
  }
});
test("Jira successful save and reload preserve the exact regression", async () => {
  const r = record();
  r.story.source = "jira";
  const props = new Map();
  const store = await jiraStore({
    view: { getContext: async () => ({ extension: { issue: { id: "81" } } }) },
    requestJira: async (path, opts) => {
      const key = path.split("/").pop();
      if (opts) props.set(key, JSON.parse(opts.body));
      return {
        ok: true,
        json: async () =>
          path.includes("?")
            ? { key: r.story.key, fields: r.story }
            : path.endsWith("properties")
              ? { keys: Array.from(props.keys(), (key) => ({ key })) }
              : { value: props.get(key) },
      };
    },
  });
  await store.save(r);
  assert.deepEqual(await store.list(), [r]);
});
test("summary parser rejects malformed amounts and never picks between two prices", () => {
  for (const text of [
    null,
    "Free shipping at ₹10,00",
    "Free delivery over ₹1k",
    "Free shipping from ₹12.50 and INR 1000",
    "Free shipping ₹1,000,000",
  ])
    assert.equal(parseThreshold(text), null);
  assert.equal(
    parseThreshold("Free shipping from ₹1,23,456, members only"),
    123456,
  );
});
