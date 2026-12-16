import { readFile } from "node:fs/promises";
import { verified } from "../domain.js";

function shape(value, keys) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k))
  );
}

// Validate every row before calling checkout, even when only the last row is bad.
export function parseExport(text) {
  let rows;
  try {
    rows = JSON.parse(text);
  } catch {
    throw Error("Expected a JSON export.");
  }
  if (!Array.isArray(rows) || !rows.length)
    throw Error("Expected a nonempty export array.");
  return rows.map((r, i) => {
    const s = r?.scenario;
    if (
      !shape(r, [
        "version",
        "status",
        "story",
        "scenario",
        "choice",
        "expected",
        "id",
        "savedAt",
      ]) ||
      !shape(r.story, ["source", "key", "summary"]) ||
      typeof r.story.key !== "string" ||
      !/^[A-Z][A-Z0-9_]{0,99}-[1-9]\d{0,18}$/.test(r.story.key) ||
      !shape(s, ["threshold", "cart", "rules"]) ||
      !shape(s.cart, ["subtotal", "coupon", "shipping", "member"]) ||
      !Array.isArray(s.rules) ||
      !s.rules.every((rule) =>
        shape(rule, ["timing", "inclusive", "membersOnly"]),
      ) ||
      !shape(r.expected, [
        "basis",
        "passes",
        "eligible",
        "net",
        "shipping",
        "total",
      ]) ||
      !verified(r, r.story.key) ||
      new Date(r.savedAt).toISOString() !== r.savedAt
    )
      throw Error("Invalid confirmed example at row " + (i + 1) + ".");
    return {
      issueKey: r.story.key,
      threshold: s.threshold,
      cart: s.cart,
      expected: r.expected,
    };
  });
}

// Only the trusted harness provides executable code. No expected values reach checkout.
export async function runExport(file, checkout, report = console.log) {
  const rows = parseExport(await readFile(file, "utf8"));
  let failed = 0;
  for (const [i, { issueKey, threshold, cart, expected }] of rows.entries()) {
    const label = issueKey + " #" + (i + 1);
    const differences = [];
    try {
      const actual = await checkout({ threshold, cart });
      for (const field of ["eligible", "shipping", "total"]) {
        const value = actual?.[field];
        if (value !== expected[field]) {
          const shown =
            typeof value === "boolean" || Number.isSafeInteger(value)
              ? String(value)
              : "<missing or invalid>";
          differences.push(
            field + " expected " + expected[field] + ", got " + shown,
          );
        }
      }
    } catch {
      differences.push("checkout threw an exception");
    }
    if (differences.length) failed++;
    report(
      differences.length
        ? "FAIL " + label + " — " + differences.join(" | ")
        : "PASS " + label,
    );
  }
  return failed ? 1 : 0;
}
