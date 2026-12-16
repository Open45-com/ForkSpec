import { compare, confirm, sample } from "./domain.js";
import { readExamples, validKey } from "./src/actions.js";

export async function linkedExamples({ issueId, invoke, requestJira }) {
  const unavailable = { status: "unavailable", examples: [] };
  if (!/^\d+$/.test(issueId)) return unavailable;
  let graph;
  try {
    graph = await invoke("linkedIssues");
  } catch {
    graph = null;
  }
  let source = "graph",
    ids = graph?.ids,
    partial = graph?.status === "partial";
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    graph.status === "unavailable"
  ) {
    // An empty index may lag behind a new Jira link. Never elevate or query another site.
    try {
      const response = await requestJira(
        "/rest/api/3/issue/" + issueId + "?fields=issuelinks",
      );
      if (!response.ok) return unavailable;
      const links = (await response.json())?.fields?.issuelinks;
      if (!Array.isArray(links)) return unavailable;
      source = "jira";
      ids = links.map((link) => (link.inwardIssue ?? link.outwardIssue)?.id);
      partial = ids.length > 5;
    } catch {
      return unavailable;
    }
  }
  const seen = new Set([String(issueId)]),
    examples = [];
  for (const id of ids.slice(0, 5)) {
    if (typeof id !== "string" || !/^\d+$/.test(id)) {
      partial = true;
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    try {
      const get = async (path) => {
        const res = await requestJira("/rest/api/3/issue/" + id + path);
        if (!res.ok) throw Error("Unavailable");
        return res.json();
      };
      const issue = await get("?fields=summary");
      const result = await readExamples(
        issue.key,
        {
          issue: () => issue,
          keys: () => get("/properties"),
          property: (_, key) => get("/properties/" + encodeURIComponent(key)),
        },
        5,
      );
      if (result.status !== "ok") partial = true;
      examples.push(...(result.examples ?? []));
    } catch {
      partial = true;
    }
  }
  return { source, status: partial ? "partial" : "ok", examples };
}

export function sampleLinks() {
  const scenario = sample();
  const r = confirm(
    { source: "sample", key: "SHOP-118", summary: "Coupon policy" },
    scenario,
    0,
    "fixture",
    "2026-12-01T00:00:00Z",
  );
  return {
    status: "sample",
    examples: [
      {
        issueKey: r.story.key,
        threshold: scenario.threshold,
        cart: scenario.cart,
        expected: r.expected,
        confirmedRule: scenario.rules[0],
      },
    ],
  };
}

// Replay the linked witness under the current rules. Never compare different carts or minima.
export function clashes(s, links) {
  return links
    .filter((e) => validKey(e.issueKey) && e.threshold === s.threshold)
    .map((e) => {
      const { results } = compare({ ...s, cart: e.cart });
      return {
        ...e,
        results,
        against: results.flatMap((r, i) =>
          r.eligible !== e.expected.eligible ? [i] : [],
        ),
      };
    })
    .filter((e) => e.against.length);
}

export function agentRequest(
  key,
  s,
  links = { status: "unavailable", examples: [] },
) {
  if (!validKey(key)) throw Error("Invalid Jira issue");
  compare(s);
  const { subtotal, coupon, shipping, member } = s.cart;
  const related = [
    ...new Set(clashes(s, links.examples).map((e) => e.issueKey)),
  ].slice(0, 2);
  const context = related.length
    ? " Verify potential conflicts by calling confirmed-examples for " +
      related.join(" and ") +
      ". Compare only matching thresholds and carts."
    : "";
  const policy =
    s.rules
      .map((r) =>
        [
          r.timing,
          r.inclusive ? "inclusive" : "strict",
          r.membersOnly ? "members" : "all",
        ].join("-"),
      )
      .join(",") +
    "," +
    (member ? "member" : "guest");
  return {
    type: "forge",
    agentKey: "forkspec-guide",
    agentName: "ForkSpec Decision Guide",
    prompt: `Compare shipping on ${key}. Use compare-shipping with threshold ${s.threshold}, subtotal ${subtotal}, coupon ${coupon}, shipping ${shipping}, policy "${policy}". Check confirmed examples and ask me which reading to save.${context}`,
  };
}
