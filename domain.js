export const sample = () => ({
  threshold: 1000,
  cart: { subtotal: 1100, coupon: 200, shipping: 50, member: false },
  rules: ["before", "after"].map((timing) => ({
    timing,
    inclusive: true,
    membersOnly: false,
  })),
});

export function validate({ threshold, cart, rules }) {
  if (
    ![threshold, cart.subtotal, cart.coupon, cart.shipping].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 999999,
    )
  )
    throw Error("Enter whole rupees from 0 to 9,99,999.");
  if (cart.coupon > cart.subtotal)
    throw Error("The coupon cannot exceed the subtotal.");
  if (
    typeof cart.member !== "boolean" ||
    !Array.isArray(rules) ||
    rules.length !== 2 ||
    !rules.every(
      (r) =>
        ["before", "after"].includes(r.timing) &&
        typeof r.inclusive === "boolean" &&
        typeof r.membersOnly === "boolean",
    )
  )
    throw Error("Invalid eligibility rule.");
}

export function compare(s) {
  validate(s);
  const { threshold, cart: c } = s;
  const net = c.subtotal - c.coupon;
  const results = s.rules.map((rule) => {
    const basis = rule.timing === "before" ? c.subtotal : net;
    const passes = rule.inclusive ? basis >= threshold : basis > threshold;
    const eligible = passes && (!rule.membersOnly || c.member);
    const shipping = eligible ? 0 : c.shipping;
    return { basis, passes, eligible, net, shipping, total: net + shipping };
  });
  const [a, b] = results;
  return {
    results,
    delta: Math.abs(a.total - b.total),
    differs: a.eligible !== b.eligible,
  };
}

// Probe both sides of every threshold, before and after the coupon.
// Keep the fee fixed. A zero fee can hide a real eligibility difference.
export function search(s) {
  validate(s);
  const { cart, threshold: t } = s;
  let checked = 0;
  for (const member of [cart.member, !cart.member])
    for (const coupon of new Set([cart.coupon, 1, 0]))
      for (const subtotal of new Set([
        t,
        t + 1,
        t - 1,
        t + coupon,
        t + coupon + 1,
        t + coupon - 1,
        coupon,
        999999,
      ])) {
        if (subtotal < coupon || subtotal > 999999) continue;
        const candidate = { ...cart, member, coupon, subtotal };
        if (
          member === cart.member &&
          coupon === cart.coupon &&
          subtotal === cart.subtotal
        )
          continue;
        checked++;
        if (compare({ ...s, cart: candidate }).differs)
          return { cart: candidate, checked };
      }
  if (compare(s).differs) return { cart, checked: checked + 1 };
  return { cart: null, checked };
}

export function confirm(story, scenario, choice, id, savedAt) {
  if (
    ![0, 1].includes(choice) ||
    !["sample", "jira"].includes(story.source) ||
    ![story.key, story.summary, id, savedAt].every(
      (v) => typeof v === "string" && v.length > 0,
    ) ||
    !Number.isFinite(Date.parse(savedAt))
  )
    throw Error("Choose a reading and a valid story.");
  const { results, differs } = compare(scenario);
  if (!differs) throw Error("Find a disagreement before confirming.");
  return structuredClone({
    version: 1,
    status: "confirmed",
    story,
    scenario,
    choice,
    expected: results[choice],
    id,
    savedAt,
  });
}

export function verified(record, key) {
  try {
    const { story, scenario, choice, id, savedAt, expected } = record;
    const rebuilt = confirm(story, scenario, choice, id, savedAt);
    return record.version === 1 &&
      record.status === "confirmed" &&
      story.key === key &&
      Object.entries(rebuilt.expected).every(([k, v]) => expected[k] === v)
      ? rebuilt
      : null;
  } catch {
    return null;
  }
}

export function parseThreshold(text) {
  if (typeof text !== "string" || !/\bfree (?:shipping|delivery)\b/i.test(text))
    return null;
  const amounts = [
    ...text.matchAll(/(?:₹|\bINR\b|\bRs\.?)\s*(\d[\d,]*(?:\.\d+)?)/gi),
  ];
  if (amounts.length !== 1) return null;
  const digits = amounts[0][1].replace(/,$/, "");
  if (!/^(?:\d{1,6}|\d{1,3},\d{3}|\d,\d{2},\d{3})$/.test(digits)) return null;
  if (/^[a-z%]/i.test(text.slice(amounts[0].index + amounts[0][0].length)))
    return null;
  return Number(digits.replaceAll(",", ""));
}
