import { test, expect } from "@playwright/test";
import { confirm, sample } from "../domain.js";

// Use the built Custom UI and the actual @forge/bridge package. Only the host is simulated.
async function host(page, options = {}) {
  await page.setViewportSize({ width: 490, height: 690 });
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
  await page.addInitScript(
    ({ record, options }) => {
      window.writes = [];
      window.__bridge = {
        callBridge: async (name, payload) => {
          if (name === "getContext")
            return { cloudId: "site", extension: { issue: { id: "99" } } };
          if (name === "openRovo") {
            if (options.noAgent) return false;
            window.agent = payload;
            return true;
          }
          if (name === "invoke" && payload.functionKey === "linkedIssues")
            return options.emptyGraph
              ? { status: "ok", ids: [] }
              : options.noGraph
                ? { status: "unavailable" }
                : { status: "ok", ids: ["7"] };
          if (name === "fetchProduct") {
            const { restPath: path, fetchRequestInit: init } = payload;
            if (path.endsWith("?fields=issuelinks"))
              return options.emptyJira
                ? {
                    status: 200,
                    headers: {},
                    body: JSON.stringify({ fields: { issuelinks: [] } }),
                  }
                : options.fallback
                  ? {
                      status: 200,
                      headers: {},
                      body: JSON.stringify({
                        fields: { issuelinks: [{ inwardIssue: { id: "7" } }] },
                      }),
                    }
                  : { status: 403, headers: {} };
            if (options.noHistory && path.endsWith("/99/properties"))
              return { status: 403, headers: {} };
            if (init.method === "PUT") {
              if (options.readOnly) return { status: 403, headers: {} };
              localStorage.setItem("jira:" + path.split("/").pop(), init.body);
              window.writes.push({ path, record: JSON.parse(init.body) });
              return { status: 201, headers: {} };
            }
            if (options.badReadback && path.includes("/99/properties/"))
              return { status: 404, headers: {} };
            const isLinked = path.includes("/7");
            const saved = Object.keys(localStorage)
              .filter((k) => k.startsWith("jira:"))
              .map((k) => ({ key: k.slice(5) }));
            const data = path.includes("?")
              ? {
                  key: isLinked ? "ORD-7" : "ORD-99",
                  fields: {
                    summary: options.summary ?? "Free shipping from ₹1,000",
                  },
                }
              : path.endsWith("properties")
                ? { keys: isLinked ? [{ key: "forkspec.v1.ref" }] : saved }
                : {
                    value: isLinked
                      ? record
                      : JSON.parse(
                          localStorage.getItem("jira:" + path.split("/").pop()),
                        ),
                  };
            return { status: 200, body: JSON.stringify(data), headers: {} };
          }
        },
      };
    },
    { record: linked, options },
  );
  await page.goto("https://panel.invalid/");
  await page.locator(".key").waitFor();
  await page.evaluate(() => document.fonts.ready);
}
test("hosted build opens the issue agent and requires confirmation before a Jira PUT", async ({
  page,
}) => {
  await host(page);
  await expect(page.locator(".key")).toContainText("ORD-99");
  await expect(page.locator("#links")).toContainText("ORD-7");
  await page.locator("#ask").click();
  expect(await page.evaluate(() => window.agent.agentKey)).toBe(
    "forkspec-guide",
  );
  expect(await page.evaluate(() => window.agent.prompt)).toContain("ORD-99");
  expect(await page.evaluate(() => window.agent.prompt)).toContain("ORD-7");
  await page.locator("#choose1").click();
  await expect(page.locator("#riskMessage")).toHaveText(
    "B breaks 1 of 1 prior example",
  );
  await expect(page.locator(".witness")).toContainText(
    "ORD-7 expected ₹900 · B gives ₹950",
  );
  await page.screenshot({ path: "test-results/selected.png" });
  await page.locator("#save").click();
  await expect(page.locator("dialog")).toContainText("ORD-7");
  await page.locator("#cancel").click();
  expect(await page.evaluate(() => window.writes)).toEqual([]);
  await page.locator("#save").click();
  await page.locator("#apply").click();
  await expect(page.locator("#notice")).toContainText(
    "Example saved and verified",
  );
  const writes = await page.evaluate(() => window.writes);
  expect(writes).toHaveLength(1);
  expect(writes[0].path).toMatch(
    /^\/rest\/api\/3\/issue\/99\/properties\/forkspec\.v1\./,
  );
  expect(writes[0].record.expected.total).toBe(950);
  await page.reload();
  await expect(page.locator("#count")).toHaveText("1");
  await expect(page.locator(".score")).toHaveText([
    "A breaks 1/2",
    "B breaks 1/2",
  ]);
  await page.locator("#saved").click();
  await expect(page.locator(".record")).toContainText("Total ₹950");
  await page.locator("#replay0").click();
  await expect(page.locator(".total strong")).toHaveText(["₹900", "₹950"]);
});
test("compact Jira shows the evidence and both receipts without scrolling", async ({
  page,
}) => {
  await host(page);
  await expect(page.locator(".witness")).toContainText("ORD-7");
  for (const width of [490, 360, 420, 640, 820]) {
    await page.setViewportSize({ width, height: 700 });
    const [a, b, links] = await Promise.all(
      ["#choose0", "#choose1", "#decision"].map((id) =>
        page.locator(id).boundingBox(),
      ),
    );
    expect(a.y).toEqual(b.y);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    expect(links.y + links.height).toBeLessThan(width === 490 ? 575 : 680);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if ([490, 360].includes(width))
      await page.screenshot({ path: "test-results/jira-" + width + ".png" });
  }
});
test("unknown story requires deliberate setup and shows Graph and Rovo failure honestly", async ({
  page,
}) => {
  await host(page, {
    summary: "Update profile settings",
    noGraph: true,
    noAgent: true,
    readOnly: true,
  });
  await expect(page.locator(".total")).toHaveCount(0);
  await expect(page.locator("#ask")).toBeDisabled();
  await page.locator("#starter").click();
  await expect(page.locator("#links")).toContainText("unavailable");
  await page.locator("#ask").click();
  await expect(page.locator("#agentStatus")).toContainText("Rovo unavailable");
  await page.locator("#choose0").click();
  await page.locator("#save").click();
  await page.locator("#apply").click();
  await expect(page.locator("#hint")).toContainText("403");
  await expect(page.locator("#count")).toHaveText("0");
});
test("unseen threshold, convergence, exact boundary and free delivery with zero fee", async ({
  page,
}) => {
  await host(page, { summary: "Free delivery from INR 2,345" });
  await expect(page.locator("#delta")).toHaveText("Same outcome");
  await expect(page.locator(".source")).toContainText(
    "1 excluded by threshold",
  );
  await expect(page.locator(".score")).toHaveCount(0);
  await page.locator("#separate").click();
  await expect(page.locator(".total strong")).toHaveText(["₹2,145", "₹2,195"]);
  await page.locator("#cartEditor summary").click();
  await page.locator("#coupon").fill("0");
  await page.locator("#edit1").click();
  await page.locator("#inclusive").selectOption("no");
  await page.locator("#apply").click();
  await expect(page.locator(".total strong")).toHaveText(["₹2,345", "₹2,395"]);
  await page.locator("#shipping").fill("0");
  await expect(page.locator("#delta")).toHaveText(
    "Eligibility differs · equal totals",
  );
  await expect(page.locator(".total strong")).toHaveText(["₹2,345", "₹2,345"]);
});
test("a successful PUT with missing readback never claims verified persistence", async ({
  page,
}) => {
  await host(page, { badReadback: true });
  await page.locator("#choose1").click();
  await page.locator("#save").click();
  await page.locator("#apply").click();
  await expect(page.locator("#hint")).toContainText("verification failed");
  await expect(page.locator("#save")).toBeDisabled();
  expect(await page.evaluate(() => window.writes.length)).toBe(1);
});
test("Jira fallback labels linked evidence without claiming Graph success", async ({
  page,
}) => {
  await host(page, { noGraph: true, fallback: true });
  await expect(page.locator(".source")).toContainText(
    "Jira links · Graph unavailable",
  );
  await expect(page.locator(".witness")).toContainText("ORD-7");
  await page.locator("#links summary").click();
  await page.locator("#use0").click();
  await expect(page.locator("#cartLine")).toContainText("ORD-7 cart");
});
test("Graph zero stays visible when Jira is empty or supplies links", async ({
  page,
}) => {
  await host(page, { emptyGraph: true, emptyJira: true });
  await expect(page.locator(".source")).toHaveText("Teamwork Graph · 0 links");
  await expect(page.locator("#links summary")).toContainText(
    "No comparable examples",
  );
  await expect(page.locator(".score")).toHaveCount(0);
});
test("an empty Graph result and a real Jira fallback remain distinct", async ({
  page,
}) => {
  await host(page, { emptyGraph: true, fallback: true });
  await expect(page.locator(".source")).toContainText(
    "Teamwork Graph · 0 links · Jira links used",
  );
  await expect(page.locator(".witness")).toContainText("ORD-7");
});
test("history denial does not turn unavailable evidence into a pass", async ({
  page,
}) => {
  await host(page, { noHistory: true, noGraph: true });
  await expect(page.locator(".source")).toHaveText(
    "History unavailable · Links unavailable",
  );
  await expect(page.locator(".score")).toHaveCount(0);
  await expect(page.locator("#count")).toHaveText("?");
});
test("replay restores the failing cart but retains the proposed rules", async ({
  page,
}) => {
  await host(page);
  await page.locator("#cartEditor summary").click();
  await page.locator("#coupon").fill("0");
  await expect(page.locator("#delta")).toHaveText("Same outcome");
  await page
    .getByRole("button", { name: "Replay failure from ORD-7" })
    .press("Enter");
  await expect(page.locator(".total strong")).toHaveText(["₹900", "₹950"]);
  await page.getByRole("button", { name: "Edit reading B" }).click();
  await page.locator("#timing").selectOption("before");
  await page.locator("#apply").click();
  await expect(page.locator(".score")).toHaveText([
    "A breaks 0/1",
    "B breaks 0/1",
  ]);
  await expect(page.locator(".witness")).toHaveCount(0);
});
