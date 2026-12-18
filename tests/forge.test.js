import { graphLinks, handler } from "../src/graph.js";
import test from "node:test";
import assert from "node:assert/strict";
import { confirm, sample } from "../domain.js";
import {
  agentRequest,
  linkedExamples,
  clashes,
  testProposals,
} from "../linked.js";
import { propose, readExamples } from "../src/actions.js";
import { examples, compareShipping } from "../src/index.js";

const issueKey = "CART-37";
const issue = async () => ({
  key: issueKey,
  fields: { summary: "Free shipping from ₹1,000" },
});
const record = confirm(
  { key: issueKey, source: "jira", summary: "Do not relay this text" },
  sample(),
  0,
  "abc",
  new Date().toISOString(),
);
test("Forge exports reject invalid issue inputs before any API request", async () => {
  for (const handler of [examples, compareShipping])
    assert.equal(
      JSON.parse(await handler({ issueKey: "../X" })).status,
      "invalid-key",
    );
});
test("agent uses the panel policy and computes new witnesses only for convergence", async () => {
  const first = await propose({ issueKey }, { issue });
  assert.deepEqual(
    first.outcome.results.map((r) => r.total),
    [900, 950],
  );
  assert.equal(first.counterexample, null);
  const control = await propose({ issueKey, coupon: "0" }, { issue });
  assert.equal(control.outcome.differs, false);
  assert.equal(control.counterexample.differs, true);
  const s = sample();
  s.rules[0].membersOnly = true;
  s.rules[1].inclusive = false;
  const request = agentRequest(issueKey, s);
  assert.equal(request.type, "forge");
  const policy = request.prompt.match(/policy "([^"]+)"/)[1];
  const result = await propose({ issueKey, policy }, { issue });
  assert.deepEqual(result.scenario, s);
  assert.equal(result.outcome.differs, false);
  assert.equal(
    (await propose({ issueKey, threshold: "4.5" }, { issue })).status,
    "invalid-amount",
  );
  assert.equal(
    (
      await propose(
        { issueKey },
        {
          issue: async () => ({
            key: issueKey,
            fields: { summary: "Sell widgets" },
          }),
        },
      )
    ).status,
    "threshold-required",
  );
});
test("as-user denial is opaque for both read actions", async () => {
  const denied = {
    issue: async () => {
      throw Error("sensitive");
    },
  };
  for (const result of [
    await propose({ issueKey }, denied),
    await readExamples(issueKey, denied),
  ]) {
    assert.equal(result.status, "unavailable");
    assert.ok(!JSON.stringify(result).includes("sensitive"));
  }
});
test("MCP projects typed confirmed data only and identifies incomplete results", async () => {
  const records = [
    record,
    { ...record, status: "proposed" },
    { ...record, expected: { ...record.expected, total: 23 } },
    null,
  ];
  const result = await readExamples(issueKey, {
    issue,
    keys: async () => ({
      keys: records.map((_, i) => ({ key: "forkspec.v1." + i })),
    }),
    property: async (_, key) => ({ value: records[Number(key.at(-1))] }),
  });
  assert.equal(result.status, "partial");
  assert.equal(result.examples.length, 1);
  assert.equal(result.examples[0].expected.total, 900);
  assert.ok(!JSON.stringify(result).includes("relay"));
});
test("curated Graph traversal excludes foreign, inaccessible and duplicate issues, replays the same linked cart", async () => {
  const calls = [];
  const result = await linkedExamples({
    issueId: "42",
    invoke: async () => ({ status: "ok", ids: ["4", "4", "bad", "6"] }),
    requestJira: async (path) => {
      calls.push(path);
      return {
        ok: !path.includes("/6?"),
        json: async () =>
          path.includes("?")
            ? issue()
            : path.endsWith("/properties")
              ? { keys: [{ key: "forkspec.v1.abc" }] }
              : { value: record },
      };
    },
  });
  assert.equal(calls.length, 4);
  assert.equal(result.status, "partial");
  const s = sample();
  s.cart.coupon = 0;
  assert.deepEqual(clashes(s, result.examples)[0].against, [1]);
  s.threshold = 1500;
  assert.deepEqual(clashes(s, result.examples), []);
});
test("Graph denial and inaccessible Jira links do not imply agreement", async () => {
  const calls = [];
  const result = await linkedExamples({
    issueId: "42",
    invoke: async () => {
      throw Error("denied");
    },
    requestJira: async (path) => {
      calls.push(path);
      return { ok: false };
    },
  });
  assert.deepEqual(calls, ["/rest/api/3/issue/42?fields=issuelinks"]);
  assert.equal(result.status, "unavailable");
});
test("real resolver binds trusted site and issue, excludes foreign ARIs and emits only counts", async (t) => {
  const { default: api } = await import("@forge/api");
  const logs = [];
  t.mock.method(console, "info", (event) => logs.push(event));
  const requests = [];
  t.mock.method(api, "asUser", () => ({
    requestTeamworkGraph: async (query, variables) => {
      requests.push({ query, variables });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            jiraWorkItemHierarchy: {
              edges: [
                "site:issue/42",
                "site:issue/5",
                "other:issue/6",
                "site:issue/5",
              ].map((id) => ({ node: { id: "ari:cloud:jira:" + id } })),
              pageInfo: { hasNextPage: false },
            },
          },
        }),
      };
    },
  }));
  const result = await handler({
    call: { functionKey: "linkedIssues", payload: { issueId: "9999" } },
    context: { cloudId: "site", extension: { issue: { id: "42" } } },
  });
  assert.deepEqual(result, { status: "partial", ids: ["5"] });
  assert.deepEqual(requests[0].variables, {
    id: "ari:cloud:jira:site:issue/42",
  });
  assert.match(
    requests[0].query,
    /jiraWorkItemHierarchy\(id: \$id, kinds: \[LINKED, BLOCKS, BLOCKED_BY\]/,
  );
  assert.deepEqual(logs, [{ reason: "graph_partial", status: 200, count: 1 }]);
});
test("title verification preserves Jira provenance and rejects stale titles", async () => {
  for (const title of ["Cart", "Earlier title"]) {
    const result = await linkedExamples({
      issueId: "99",
      invoke: async () => ({
        source: "jira",
        status: "ok",
        ids: ["7"],
        verifiedTitles: [{ id: "7", key: "QA-7", title }],
      }),
      requestJira: async (path) =>
        Response.json(
          path.endsWith("/properties")
            ? { keys: [] }
            : { key: "QA-7", fields: { summary: "Cart" } },
        ),
    });
    assert.equal(result.source, "jira");
    assert.equal(result.verifiedTitles, title === "Cart" ? 1 : undefined);
  }
});
test("Graph HTTP and GraphQL failures log only safe structural fields", async (t) => {
  const { default: api } = await import("@forge/api");
  const logs = [];
  let status = 200;
  t.mock.method(api, "asUser", () => ({
    requestTeamworkGraph: async () => ({
      ok: status === 200,
      status,
      json: async () => ({
        errors: [
          {
            message: "SECRET",
            path: ["jiraWorkItemHierarchy", "edges", 3, "SECRET"],
            extensions: { code: status === 200 ? "FORBIDDEN" : "SECRET" },
          },
        ],
      }),
    }),
  }));
  for (status of [200, 403]) {
    const result = await graphLinks(
      { context: { cloudId: "private", extension: { issue: { id: "42" } } } },
      (event) => logs.push(event),
    );
    assert.deepEqual(result, { status: "unavailable" });
  }
  assert.deepEqual(logs, [
    {
      reason: "graph_query_error",
      status: 200,
      code: "FORBIDDEN",
      path: "jiraWorkItemHierarchy.edges.[].?",
    },
    {
      reason: "graph_http_error",
      status: 403,
      code: "OTHER",
      path: "jiraWorkItemHierarchy.edges.[].?",
    },
  ]);
});
test("Forge handlers use asUser routes for the live action contract", async (t) => {
  const { default: api } = await import("@forge/api");
  const paths = [];
  t.mock.method(api, "asUser", () => ({
    requestJira: async (path) => {
      paths.push(path.value);
      return {
        ok: true,
        json: async () =>
          path.value.endsWith("/properties")
            ? { keys: [{ key: "forkspec.v1.abc" }] }
            : path.value.endsWith(".abc")
              ? { value: record }
              : issue(),
      };
    },
  }));
  const a = JSON.parse(await compareShipping({ issueKey }));
  const b = JSON.parse(await examples({ issueKey }));
  assert.equal(a.outcome.delta, 50);
  assert.equal(b.examples[0].expected.total, 900);
  assert.deepEqual(paths, [
    "/rest/api/3/issue/CART-37?fields=summary",
    "/rest/api/3/issue/CART-37?fields=summary",
    "/rest/api/3/issue/CART-37/properties",
    "/rest/api/3/issue/CART-37/properties/forkspec.v1.abc",
  ]);
});
test("successful Graph response returns only same-site IDs and records a safe count", async (t) => {
  const { default: api } = await import("@forge/api");
  const logs = [];
  t.mock.method(api, "asUser", () => ({
    requestTeamworkGraph: async () => ({
      status: 200,
      ok: true,
      json: async () => ({
        data: {
          jiraWorkItemHierarchy: {
            edges: [{ node: { id: "ari:cloud:jira:site:issue/71" } }],
            pageInfo: { hasNextPage: false },
          },
        },
      }),
    }),
  }));
  assert.deepEqual(
    await graphLinks(
      { context: { cloudId: "site", extension: { issue: { id: "3" } } } },
      (e) => logs.push(e),
    ),
    { status: "ok", ids: ["71"] },
  );
  assert.deepEqual(logs, [{ reason: "graph_success", status: 200, count: 1 }]);
});
test("both proposals replay current and linked carts with their own membership and fee", () => {
  const guest = sample();
  guest.cart.shipping = 0;
  const current = confirm(record.story, guest, 0, "guest", record.savedAt);
  const member = sample();
  member.cart.member = true;
  member.cart.shipping = 79;
  const linked = confirm(
    { ...record.story, key: "SHOP-2" },
    member,
    0,
    "member",
    record.savedAt,
  );
  const proposal = sample();
  proposal.rules[0].membersOnly = true;
  proposal.cart.member = true;
  proposal.cart.coupon = 0;
  const evidence = {
    issueKey: linked.story.key,
    cart: member.cart,
    threshold: member.threshold,
    expected: linked.expected,
  };
  const report = testProposals(
    proposal,
    [current],
    [evidence, { ...evidence, threshold: 888 }],
  );
  assert.equal(report.excluded, 1);
  assert.equal(report.cases.length, 2);
  assert.deepEqual(report.broken, [1, 2]);
  assert.deepEqual(
    report.failures.map((e) => e.against),
    [[0, 1], [1]],
  );
  assert.deepEqual(
    report.cases.map((e) => e.results[1].total),
    [900, 979],
  );
  assert.equal(report.cases[0].current, true);
  assert.equal(proposal.cart.coupon, 0);
});
test("no available cases and other thresholds contribute no passes", () => {
  const report = testProposals({ ...sample(), threshold: 1001 }, [record], []);
  assert.deepEqual(report, {
    excluded: 1,
    cases: [],
    broken: [0, 0],
    failures: [],
  });
  assert.equal(testProposals(sample(), [], []).cases.length, 0);
});
