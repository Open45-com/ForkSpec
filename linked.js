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
  const graphEmpty =
    graph?.status === "ok" &&
    Array.isArray(graph.ids) &&
    graph.ids.length === 0;
  const noFallback = graphEmpty
    ? { source: "graph", status: "partial", graphEmpty, examples: [] }
    : unavailable;
  let source = graph?.source === "jira" ? "jira" : "graph",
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
      if (!response.ok) return noFallback;
      const links = (await response.json())?.fields?.issuelinks;
      if (!Array.isArray(links)) return noFallback;
      if (graphEmpty && links.length === 0)
        return { source: "graph", status: "ok", graphEmpty, examples: [] };
      source = "jira";
      ids = links.map((link) => (link.inwardIssue ?? link.outwardIssue)?.id);
      partial = ids.length > 5;
    } catch {
      return noFallback;
    }
  }
  const seen = new Set([String(issueId)]),
    examples = [];
  let verifiedTitles = 0;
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
      if (
        graph?.verifiedTitles?.some(
          (item) =>
            item.id === id &&
            item.key === issue.key &&
            item.title === issue.fields?.summary,
        )
      )
        verifiedTitles++;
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
  return {
    source,
    graphEmpty,
    status: partial ? "partial" : "ok",
    examples,
    ...(verifiedTitles ? { verifiedTitles } : {}),
  };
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

// Each saved cart keeps its coupon, fee and membership. Only the rules change.
export function testProposals(s, records, links) {
  const current = records.map(({ story, scenario, choice, expected }) => ({
    issueKey: story.key,
    threshold: scenario.threshold,
    cart: scenario.cart,
    confirmedRule: scenario.rules[choice],
    expected,
    current: true,
  }));
  const all = [...current, ...links];
  const cases = all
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
    });
  return {
    cases,
    excluded: all.length - cases.length,
    broken: [0, 1].map(
      (i) => cases.filter((e) => e.against.includes(i)).length,
    ),
    failures: cases.filter((e) => e.against.length),
  };
}

export function clashes(s, links) {
  return testProposals(s, [], links).failures;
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
