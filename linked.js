import { compare, confirm, sample } from "./domain.js";
import { readExamples, validKey } from "./src/actions.js";

export const hierarchy = `query ForkSpec_linkedDecisions($workItemAri: ID!) {
  jiraWorkItemHierarchy(id: $workItemAri, kinds: [LINKED, BLOCKS, BLOCKED_BY], first: 5) {
    edges { node { ... on JiraWorkItem { id } } }
    pageInfo { hasNextPage }
  }
}`;

export async function linkedExamples({
  cloudId,
  issueId,
  requestTeamworkGraph,
  requestJira,
}) {
  const unavailable = { status: "unavailable", examples: [] };
  if (!cloudId || !issueId) return unavailable;
  const prefix = "ari:cloud:jira:" + cloudId + ":issue/";
  try {
    const response = await requestTeamworkGraph(hierarchy, {
      workItemAri: prefix + issueId,
    });
    const connection = response.data?.jiraWorkItemHierarchy;
    if (response.errors?.length || !Array.isArray(connection?.edges))
      return unavailable;
    let partial = Boolean(
      connection.pageInfo?.hasNextPage || connection.edges.length > 5,
    );
    const seen = new Set([String(issueId)]),
      examples = [];
    for (const edge of connection.edges.slice(0, 5)) {
      const ari = edge?.node?.id;
      if (
        typeof ari !== "string" ||
        !ari.startsWith(prefix) ||
        !/^\d+$/.test(ari.slice(prefix.length))
      ) {
        partial = true;
        continue;
      }
      const id = ari.slice(prefix.length);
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
    return { status: partial ? "partial" : "ok", examples };
  } catch {
    return unavailable;
  }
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
