export const policies = {
  refund: {
    name: "Refund window",
    limit: "Days to request a refund",
    variable: "Delivery delay (days)",
    first: "From purchase",
    second: "From delivery",
    unit: "Day",
    yes: "Refund",
    no: "Decline",
    question: "When does the refund clock start?",
    defaults: [30, 3],
    input: (limit, delay, day) => ({
      limit,
      deliveryDay: delay,
      requestDay: day,
    }),
    evaluate: ({ limit, deliveryDay, requestDay }) => [
      requestDay <= limit,
      requestDay - deliveryDay <= limit,
    ],
  },
  seats: {
    name: "Seat limit",
    limit: "Plan capacity",
    variable: "Pending invitations",
    first: "Count active users",
    second: "Reserve invited seats",
    unit: "Active",
    yes: "Admit",
    no: "Block",
    question: "Do pending invitations reserve a seat for the next signup?",
    defaults: [10, 2],
    input: (limit, pending, active) => ({ limit, pending, active }),
    evaluate: ({ limit, pending, active }) => [
      active < limit,
      active + pending < limit,
    ],
  },
};
export function detectPolicy(summary) {
  const refund = /\brefunds?\b/i.test(summary);
  const seats = /\bseats?\b/i.test(summary);
  if (refund === seats) return null;
  const matches = [...summary.matchAll(/\b(\d+)\b/g)];
  if (matches.length !== 1 || !/^[1-9]\d{0,3}$/.test(matches[0][1]))
    return null;
  if (!(refund ? /\b\d+[ -]days?\b/i : /\b\d+[ -]seats?\b/i).test(summary))
    return null;
  return { kind: refund ? "refund" : "seats", limit: Number(matches[0][1]) };
}
export function boundaries(kind, n, k) {
  const spec = policies[kind];
  if (
    !spec ||
    ![n, k].every(Number.isInteger) ||
    n < 1 ||
    n > 9999 ||
    k < 1 ||
    k > n
  )
    throw Error(
      "Use a whole limit from 1 to 9999 and a second value from 1 to the limit.",
    );
  const points =
    kind === "refund"
      ? [n, n + 1, n + k, n + k + 1]
      : [n - k - 1, n - k, n - 1, n];
  return [...new Set(points.filter((v) => v >= 0))].map((value) => {
    const input = spec.input(n, k, value);
    return { value, input, results: spec.evaluate(input) };
  });
}
export function suite(kind, n, k, choice) {
  if (![0, 1].includes(choice)) throw Error("Select a rule.");
  const cases = boundaries(kind, n, k).map(({ input, results }) => ({
    input,
    expected: results[choice],
  }));
  return [
    "// ForkSpec · " +
      policies[kind].name +
      " · " +
      (choice ? policies[kind].second : policies[kind].first),
    'import test from "node:test";',
    'import assert from "node:assert/strict";',
    "import { " + kind + ' as decide } from "./policy.mjs";',
    "const cases = " + JSON.stringify(cases, null, 2) + ";",
    "for (const { input, expected } of cases) test(JSON.stringify(input), async () => {",
    "  assert.equal(await decide(input), expected);",
    "});",
    "",
  ].join("\n");
}
