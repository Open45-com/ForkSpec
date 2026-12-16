import { test, expect } from "@playwright/test";
import { confirm, sample } from "../domain.js";

// Use the built Custom UI and the actual @forge/bridge package. Only the host is simulated.
test("hosted build opens the issue agent and requires confirmation before a Jira PUT", async ({
  page,
}) => {
  const linked = confirm(
    { source: "jira", key: "ORD-7", summary: "Free shipping from ₹1,000" },
    sample(),
    0,
    "ref",
    new Date().toISOString(),
  );
  await page.route("https://panel.invalid/**", (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    return route.fulfill({ path: "dist/" + (file || "index.html") });
  });
  await page.addInitScript((record) => {
    window.writes = [];
    window.__bridge = {
      callBridge: async (name, payload) => {
        if (name === "getContext")
          return { cloudId: "site", extension: { issue: { id: "99" } } };
        if (name === "openRovo") {
          window.agent = payload;
          return true;
        }
        if (name === "requestTeamworkGraph")
          return {
            data: {
              jiraWorkItemHierarchy: {
                edges: [{ node: { id: "ari:cloud:jira:site:issue/7" } }],
                pageInfo: { hasNextPage: false },
              },
            },
          };
        if (name === "fetchProduct") {
          const { restPath: path, fetchRequestInit: init } = payload;
          if (init.method === "PUT") {
            window.writes.push({ path, record: JSON.parse(init.body) });
            return { status: 201, headers: {} };
          }
          const isLinked = path.includes("/7");
          const data = path.includes("?")
            ? {
                key: isLinked ? "ORD-7" : "ORD-99",
                fields: { summary: "Free shipping from ₹1,000" },
              }
            : path.endsWith("properties")
              ? { keys: isLinked ? [{ key: "forkspec.v1.ref" }] : [] }
              : { value: record };
          return { status: 200, body: JSON.stringify(data), headers: {} };
        }
      },
    };
  }, linked);
  await page.goto("https://panel.invalid/");
  await expect(page.locator(".key")).toContainText("ORD-99");
  await expect(page.locator("#links")).toContainText("ORD-7");
  await page.locator("#ask").click();
  expect(await page.evaluate(() => window.agent.agentKey)).toBe(
    "forkspec-guide",
  );
  expect(await page.evaluate(() => window.agent.prompt)).toContain("ORD-99");
  expect(await page.evaluate(() => window.agent.prompt)).toContain("ORD-7");
  await page.locator("#choose1").click();
  await page.locator("#save").click();
  await expect(page.locator("dialog")).toContainText("ORD-7");
  await page.locator("#cancel").click();
  expect(await page.evaluate(() => window.writes)).toEqual([]);
  await page.locator("#save").click();
  await page.locator("#apply").click();
  await expect(page.locator("#notice")).toContainText("Example saved");
  const writes = await page.evaluate(() => window.writes);
  expect(writes).toHaveLength(1);
  expect(writes[0].path).toMatch(
    /^\/rest\/api\/3\/issue\/99\/properties\/forkspec\.v1\./,
  );
  expect(writes[0].record.expected.total).toBe(950);
});
