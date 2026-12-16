import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { boundaries, detectPolicy, suite } from "../policies.js";
test("detect a single supported limit and skip ambiguous summaries", () => {
  assert.deepEqual(detectPolicy("Refund within 14 days"), {
    kind: "refund",
    limit: 14,
  });
  assert.equal(detectPolicy("Offer 25 seats").limit, 25);
  assert.equal(detectPolicy("Refund within 14 or 30 days"), null);
  assert.equal(detectPolicy("Update profile settings"), null);
  for (const kind of ["refund", "seats"]) {
    assert.throws(() => boundaries(kind, 2, 3));
    for (const n of [1, 30, 9999])
      for (const k of [1, n]) {
        const rows = boundaries(kind, n, k);
        assert.equal(
          rows.find((r) => r.results[0] !== r.results[1]).value,
          kind === "refund" ? n + 1 : n - k,
        );
      }
  }
});
test("export catches incorrect implementations for both policy families", () => {
  const dir = mkdtempSync(join(tmpdir(), "forkspec-"));
  try {
    writeFileSync(
      join(dir, "policy.mjs"),
      "export const seats=x=>x.active<x.limit;export const refund=x=>x.requestDay<=x.limit",
    );
    for (const kind of ["refund", "seats"])
      for (const i of [0, 1]) {
        writeFileSync(join(dir, "case.test.mjs"), suite(kind, 15, 3, i));
        const result = spawnSync(process.execPath, ["case.test.mjs"], {
          cwd: dir,
          env: { ...process.env, NODE_TEST_CONTEXT: "" },
          encoding: "utf8",
        });
        assert.equal(result.status, i, result.stderr + result.stdout);
      }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
