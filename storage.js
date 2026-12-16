import { linkedExamples, agentRequest, sampleLinks } from "./linked.js";
import { verified } from "./domain.js";

export const sampleStory = {
  source: "sample",
  key: "SHOP-142",
  summary: "Free shipping on orders of ₹1,000 or more",
};
const localKey = "forkspec:v1:SHOP-142";
export const localStore = {
  story: sampleStory,
  sample: true,
  links: sampleLinks,
  async list() {
    return JSON.parse(localStorage.getItem(localKey) || "[]")
      .map((r) => verified(r, sampleStory.key))
      .filter(Boolean);
  },
  async save(record) {
    localStorage.setItem(
      localKey,
      JSON.stringify([record, ...(await this.list())]),
    );
  },
  reset() {
    localStorage.removeItem(localKey);
  },
};

export async function jiraStore({ view, requestJira, invoke, rovo }) {
  const {
    extension: { issue },
  } = await view.getContext();
  const path = "/rest/api/3/issue/" + encodeURIComponent(issue.id);
  const prefix = "forkspec.v1.";
  async function call(url, options) {
    const response = await requestJira(path + url, options);
    if (!response.ok)
      throw Error(
        "Jira returned " +
          response.status +
          ". Check issue access and try again.",
      );
    if (!options) return response.json();
  }
  const { key, fields } = await call("?fields=summary");
  return {
    story: { source: "jira", key, summary: fields.summary },
    links: () =>
      linkedExamples({
        issueId: issue.id,
        invoke,
        requestJira,
      }),
    ask: (scenario, links) => rovo.open(agentRequest(key, scenario, links)),
    async list() {
      const { keys } = await call("/properties");
      const found = [];
      for (const prop of keys.filter((p) => p.key.startsWith(prefix))) {
        const { value } = await call(
          "/properties/" + encodeURIComponent(prop.key),
        );
        const example = verified(value, key);
        if (example?.story.source !== "jira") continue;
        if (example) found.push(example);
      }
      return found.sort(
        (a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt),
      );
    },
    async save(record) {
      const path = "/properties/" + prefix + record.id;
      await call(path, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      // A successful write can be followed by a failed read. Never retry that PUT automatically.
      try {
        const { value } = await call(path);
        const readback = verified(value, key);
        if (
          !readback ||
          readback.story.source !== "jira" ||
          readback.id !== record.id ||
          readback.savedAt !== record.savedAt ||
          readback.choice !== record.choice ||
          readback.story.summary !== record.story.summary ||
          readback.scenario.threshold !== record.scenario.threshold ||
          !Object.entries(record.scenario.cart).every(
            ([k, v]) => readback.scenario.cart[k] === v,
          ) ||
          !record.scenario.rules.every((rule, i) =>
            Object.entries(rule).every(
              ([k, v]) => readback.scenario.rules[i][k] === v,
            ),
          )
        )
          throw Error();
        return readback;
      } catch {
        return null;
      }
    },
  };
}
