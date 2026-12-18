# ForkSpec

When Forge reports `OperationNotSupported` for the hierarchy filter, Jira supplies the links. The app checks up to five linked titles through Teamwork Graph `objects` as the viewer. A verified title requires a matching site, issue ID, key and summary. It confirms the record title only. Jira remains the source of the relationship.

Codegeist 2026 · Software Teams · Jira Forge Custom UI

**Would this customer pay ₹900 or ₹950?** A checkout story promises free shipping from ₹1,000. A ₹1,100 cart with a ₹200 coupon qualifies if the threshold is checked before discount. Checking afterwards adds ₹50 shipping. ForkSpec turns that ambiguity into a reproducible acceptance example a product manager can confirm.

## Try a second requirement

Choose **Refund window** or **Seat limit**. The Jira family selector sits beside the issue key. Simple summaries such as “Refund within 14 days” and “Allow 10 seats” suggest a family and limit. Check the inputs before choosing a reading. For 14 days with delivery on day 3, a day-15 claim fails the purchase rule and passes the delivery rule. With ten seats and two pending invites, the rules disagree at eight active users.

Choose a rule and download the Node tests. Put a trusted policy.mjs beside the download, export the indicated boolean function and run the displayed command. These comparisons are local and temporary. Linked Jira history, save, Rovo and MCP currently cover shipping only.

## Primary demo in Jira Cloud

Open an editable Jira work item, select **••• → Compare shipping with ForkSpec** or **Apps → ForkSpec**, then **Ask Rovo**. The production build reads the active issue and opens ForkSpec Decision Guide with the current rules and cart. Linked decisions use Teamwork Graph with a labeled Jira issue-link fallback. The PM explicitly confirms each Jira write. The Forge MCP action reads confirmed cases as the caller.

See [Jira setup, live prompt and proof checklist](JIRA-DEMO.md) and [Marketplace draft and distribution constraints](MARKETPLACE.md). Live tenant verification and all release actions remain with central setup.

## Offline development sample

Use Node 22.14+ and npm. From the repository root run the following commands.

```powershell
npm ci
npm run dev
```

Open http://127.0.0.1:5173/ in a browser with local storage enabled. The port is strict. No Jira credentials, site, backend or AI service are needed. Synthetic story SHOP-142 uses browser storage scoped to this origin. The reset arrow asks before clearing only this sample's saved records. Drafts disappear on reload.

### First minute

1. Compare the two receipts. Reading A checks ₹1,100 and waives shipping. B checks ₹900 and charges ₹50.
2. Change the coupon to 0. Both totals become ₹1,100. **Find a counterexample** searches for a new cart that separates the rules.
3. Restore the sample with reset if you want the opening numbers. Choose B and **Save example**. The confirmed result specifies the inputs, rule, eligibility, fee and ₹950 total.
4. Replay the snapshot. Edit B to check before discount too. Search reports no split. Change B to “More than” to expose the exact boundary, or require membership and toggle the shopper.

## Checks

```powershell
npm test
npm run e2e
npm run build
npm audit
```

The browser suite starts Vite if needed and uses installed Chrome. With Edge set `$env:CHROME_CHANNEL = 'msedge'` first. The production build creates the relative-path Forge resource in dist. Use the dev command for standalone sample mode.

The Node suite covers the sample, invalid values, maximums, unseen amounts, a separate oracle over 34,560 small carts and rule combinations, mocked Jira persistence and denial, an exact `app.rovo` metadata check, local schema validation of the remaining Forge template and an MCP stdio client round trip. Browser checks cover saving, downloading, reloading, replaying, resetting, editing, convergence and widths from 360 to 1280 pixels.

## Decision model

The two proposals come from a fixed shipping template. The Jira summary parser suggests a threshold for a single explicit INR amount with “free shipping” or “free delivery”. Other summaries require an explicit threshold or starting example before comparison. This is a shipping-specific editor. It does not infer arbitrary business logic, read descriptions or resolve contradictions in prose.

Amounts are whole rupees from 0 through 999,999. Coupon cannot exceed subtotal. Both readings use the same discounted cart for payment. Each rule independently selects the eligibility basis, inclusive or strict comparison and membership restriction. A waived zero fee can change eligibility without changing price.

Search keeps the fee fixed and tries the current and opposite membership states, current coupon, ₹1 and ₹0, and values adjacent to both threshold crossings plus endpoints. It checks at most 49 carts including the original fallback. Every hit is re-evaluated. An unsuccessful bounded search makes no global equivalence claim. Edits clear the chosen reading. Only a real eligibility split can be confirmed.

Saved examples are independent history snapshots, so conflicting decisions can coexist. Replay creates a proposal. Exports include both readings and the chosen expected outcome. Calculations are checked again when loading. This is regression data, not evidence that checkout code already passes it.

## Jira integration and remaining release work

The [issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) uses [requestJira](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestJira/) as the current user. It reads the issue summary and stores each decision under a separate [issue property](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-properties/) named `forkspec.v1.<uuid>`. The panel checks a successful PUT by reading the same property back before claiming verification. **Try sample** switches to local data. No Jira property is changed by sample reset.

The template and mocked REST contract have been checked locally. The latest action, permissions, Rovo launch, Graph result and persistence need central retesting in Jira. Issue properties are visible and editable to appropriately authorized callers. Never store secrets. History loads one read per property, filters by current issue key and does not migrate records across issue renames. Snapshot confirmation is not a signed approval.

The [Codegeist rules](https://codegeist2026.devpost.com/rules) require a working Forge app, a judge installation link and setup instructions, and a public YouTube demonstration. Keep the demo under five minutes. [Forge distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) and submission remain separate release steps.

## Run a saved decision against checkout

From the repository root, use Node 22.14+ alone. No npm install or Jira login is needed for this test. The synthetic fixture confirms **before discount**. Both illustrative adapters implement inclusive thresholds for all shoppers independently of ForkSpec's evaluator.

```powershell
node regression/demo.js before regression/confirmed.json
node regression/demo.js after regression/confirmed.json
```

The first command exits 0. The second intentionally exits 1.

```text
PASS SHOP-142 #1
FAIL SHOP-142 #1 — eligible expected true, got false | shipping expected 0, got 50 | total expected 900, got 950
```

For your own checkout, open **Saved → Export JSON** and keep the file under the ignored exports directory. In a trusted Node test harness at the repository root, import your own checkout implementation directly. Adapt its arguments and return fields if necessary.

```js
import { runExport } from "./regression/runner.js";
import { checkout } from "./my-checkout.js";

process.exitCode = await runExport("./exports/forkspec-SHOP-142.json", checkout);
```

The function receives `{ threshold, cart: { subtotal, coupon, shipping, member } }`. Amounts are whole INR, input shipping is the standard fee and member is boolean. Return `{ eligible, shipping, total }` synchronously or via a promise. Output shipping is the fee charged. The runner withholds the confirmed rule and expected receipt from checkout.

The runner validates every version 1 row before calling checkout. It rejects empty arrays, unknown fields, unconfirmed rows and inconsistent calculations. It treats text as data and never loads code from the export. Each saved decision is tested, including contradictory history. The demo exits 2 for invalid input or usage. The library throws on invalid files and returns 1 for mismatches or checkout exceptions. A consistent export is not a signed approval.

**Read-only MCP consumers** can use the same checkout contract. From each Atlassian `confirmed-examples` result in `examples`, or each offline `get_confirmed_examples` array item, pass only `{threshold, cart}` and compare the three outputs against `expected`. Treat unavailable, partial or empty results as incomplete evidence. The CLI accepts full UI exports only.

**Evidence.** Local tests exercise both the checked-in fixture and a browser download confirming the opposite policy. The hosted browser tests simulate Jira. Central testing separately verified a live save and readback on SHOP-43. No production checkout or live MCP server was used for the runner tests.

## Optional offline MCP handoff

Export JSON from Saved examples. Configure an MCP stdio client to launch Node with the absolute path to mcp.js followed by the absolute path to that one JSON file. For example, from the repository root run the following command after placing the export in the ignored exports directory.

```powershell
node mcp.js "./exports/forkspec-SHOP-142.json"
```

The server waits for an MCP client. Call `get_confirmed_examples` with `{"issueKey":"SHOP-142"}`. It returns the source (sample or Jira), inputs, confirmed rule, expected result and timestamp. It skips other keys, proposals and inconsistent calculations. The snapshot is user-supplied data and has no live Jira connection. Re-export to update it. Keep exports private.

Inter is bundled locally through Fontsource. Icons use Lucide. The brand mark and parcel illustration are original SVGs.
