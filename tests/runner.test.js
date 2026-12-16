import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { runExport, parseExport } from "../regression/runner.js";
import { beforeDiscount, afterDiscount } from "../regression/adapters.js";
import { regression } from "../src/actions.js";

const fixture = "regression/confirmed.json";
const data = await readFile(fixture, "utf8");
const [row] = JSON.parse(data);

test("the same export passes before and fails after with all three differences", () => {
  const run = (policy, file = fixture) =>
    spawnSync(process.execPath, ["regression/demo.js", policy, file], {
      encoding: "utf8",
    });
  const pass = run("before"),
    fail = run("after");
  assert.equal(pass.status, 0);
  assert.match(pass.stdout, /PASS SHOP-142 #1/);
  assert.equal(fail.status, 1);
  assert.match(
    fail.stdout,
    /FAIL SHOP-142 #1 .*eligible expected true, got false .*shipping expected 0, got 50 .*total expected 900, got 950/,
  );
  assert.equal(run("before", "README.md").status, 2);
  assert.equal(run("./regression/adapters.js").status, 2);
});
test("reject malformed, altered, unconfirmed and extra fields across the whole export", () => {
  for (const text of [
    "not JSON",
    "null",
    "[]",
    "{}",
    "[null]",
    '[{"__proto__":{}}]',
  ])
    assert.throws(() => parseExport(text));
  for (const mutate of [
    (r) => (r.status = "proposed"),
    (r) => (r.version = 2),
    (r) => (r.choice = "0"),
    (r) => (r.story.key = "X-7\nspoof"),
    (r) => (r.savedAt = "yesterday"),
    (r) => (r.expected.eligible = 1),
    (r) => (r.expected.shipping = 50),
    (r) => (r.expected.total = 950),
    (r) => (r.scenario.cart.member = "false"),
    (r) => (r.scenario.cart.shipping = -1),
    (r) => (r.scenario.cart.coupon = 1200),
    (r) => (r.scenario.cart.subtotal = 1000.5),
    (r) => (r.scenario.rules[1].timing = "before"),
    (r) => (r.scenario.rules[0].code = "throw Error()"),
    (r) => (r.scenario.cart.checkout = "anything"),
    (r) => (r.adapter = "./file.js"),
  ]) {
    const bad = structuredClone(row);
    mutate(bad);
    assert.throws(() => parseExport(JSON.stringify([row, bad])), /row 2/);
  }
});
test("trusted async checkout sees just the MCP input projection and no answer", async () => {
  const jira = regression(
    { ...row, story: { ...row.story, source: "jira" } },
    row.story.key,
  );
  let input;
  const result = await runExport(
    fixture,
    async (args) => {
      input = args;
      return beforeDiscount(args);
    },
    () => {},
  );
  assert.equal(result, 0);
  assert.deepEqual(input, { threshold: jira.threshold, cart: jira.cart });
  assert.equal(afterDiscount(input).total, 950);
});
test("bad adapter results and rejected promises fail the check", async () => {
  for (const fn of [
    () => null,
    () => ({ ...row.expected, total: "900" }),
    () => ({ ...row.expected, eligible: false }),
    async () => {
      throw Error("private");
    },
  ]) {
    const lines = [];
    assert.equal(await runExport(fixture, fn, (line) => lines.push(line)), 1);
    assert.match(lines[0], /^FAIL /);
    assert.doesNotMatch(lines[0], /private/);
  }
});
