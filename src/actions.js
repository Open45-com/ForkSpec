import {
  compare,
  parseThreshold,
  sample,
  search,
  verified,
} from "../domain.js";

export const validKey = (key) =>
  typeof key === "string" && /^[A-Z][A-Z0-9_]{0,99}-[1-9]\d{0,18}$/.test(key);
const unavailable = {
  status: "unavailable",
  message: "Check Jira access and app consent. No conclusions can be drawn.",
};

// Return only typed, recomputed fields. Jira issue properties are editable by other callers.
export function regression(value, key) {
  const r = verified(value, key);
  if (r?.story.source !== "jira") return null;
  const { threshold, cart, rules } = r.scenario;
  const { subtotal, coupon, shipping, member } = cart;
  const { timing, inclusive, membersOnly } = rules[r.choice];
  return {
    issueKey: key,
    savedAt: new Date(r.savedAt).toISOString(),
    threshold,
    cart: { subtotal, coupon, shipping, member },
    confirmedRule: { timing, inclusive, membersOnly },
    expected: r.expected,
  };
}

export async function readExamples(key, reader, limit = 10) {
  if (!validKey(key)) return { status: "invalid-key" };
  try {
    const issue = await reader.issue(key);
    if (issue.key !== key) return unavailable;
    const { keys } = await reader.keys(key);
    const properties = keys.filter((p) =>
      /^forkspec\.v1\.[a-zA-Z0-9-]{1,64}$/.test(p.key),
    );
    const examples = [];
    let partial = properties.length > limit;
    for (const property of properties.slice(0, limit)) {
      try {
        const { value } = await reader.property(key, property.key);
        const record = regression(value, key);
        if (record) examples.push(record);
        else partial = true;
      } catch {
        partial = true;
      }
    }
    return {
      status: partial ? "partial" : "ok",
      issueKey: key,
      currency: "INR",
      examples,
    };
  } catch {
    return unavailable;
  }
}

export async function propose(payload, reader) {
  const { issueKey } = payload;
  if (!validKey(issueKey)) return { status: "invalid-key" };
  let issue;
  try {
    issue = await reader.issue(issueKey);
    if (issue.key !== issueKey) return unavailable;
  } catch {
    return unavailable;
  }
  const scenario = sample(),
    defaults = [];
  if (payload.policy !== undefined) {
    const parts =
      typeof payload.policy === "string" ? payload.policy.split(",") : [];
    if (
      parts.length !== 3 ||
      !["member", "guest"].includes(parts[2]) ||
      !parts
        .slice(0, 2)
        .every((p) =>
          /^(before|after)-(inclusive|strict)-(members|all)$/.test(p),
        )
    )
      return { status: "invalid-policy" };
    scenario.cart.member = parts[2] === "member";
    scenario.rules = parts.slice(0, 2).map((p) => {
      const [timing, comparison, audience] = p.split("-");
      return {
        timing,
        inclusive: comparison === "inclusive",
        membersOnly: audience === "members",
      };
    });
  }
  for (const field of ["threshold", "subtotal", "coupon", "shipping"]) {
    const input = payload[field];
    if (input === undefined) {
      if (field === "threshold") {
        const amount = parseThreshold(issue.fields?.summary ?? "");
        if (amount === null) return { status: "threshold-required" };
        scenario.threshold = amount;
      } else defaults.push(field);
    } else {
      if (typeof input !== "string" || !/^\d{1,6}$/.test(input))
        return { status: "invalid-amount", field };
      if (field === "threshold") scenario.threshold = Number(input);
      else scenario.cart[field] = Number(input);
    }
  }
  if (scenario.cart.coupon > scenario.cart.subtotal)
    return { status: "coupon-exceeds-subtotal" };
  const outcome = compare(scenario);
  const hit = outcome.differs ? null : search(scenario).cart;
  return {
    status: "proposed",
    issueKey,
    currency: "INR",
    defaults,
    thresholdSource: payload.threshold === undefined ? "summary" : "input",
    scenario,
    outcome,
    counterexample: hit
      ? { cart: hit, ...compare({ ...scenario, cart: hit }) }
      : null,
  };
}
