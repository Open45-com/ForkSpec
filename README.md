# ForkSpec

Codegeist 2026 · Software Teams · Jira Forge Custom UI

**Would this customer pay ₹900 or ₹950?** A checkout story promises free shipping from ₹1,000. A ₹1,100 cart with a ₹200 coupon qualifies if the threshold is checked before discount. Checking afterwards adds ₹50 shipping. ForkSpec turns that ambiguity into a reproducible acceptance example a product manager can confirm.

## Run the sample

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

The Node suite covers the sample, invalid values, maximums, unseen amounts, a separate oracle over 34,560 small carts and rule combinations, mocked Jira persistence and denial, local Forge manifest validation and an MCP stdio client round trip. Browser checks cover saving, downloading, reloading, replaying, resetting, editing, convergence and widths from 360 to 1280 pixels.

## Decision model

The two proposals come from a fixed shipping template. The Jira summary parser suggests a threshold for a single explicit INR amount with “free shipping” or “free delivery”. Other summaries prompt manual review of the sample threshold. This is a shipping-specific editor. It does not infer arbitrary business logic, read descriptions or resolve contradictions in prose.

Amounts are whole rupees from 0 through 999,999. Coupon cannot exceed subtotal. Both readings use the same discounted cart for payment. Each rule independently selects the eligibility basis, inclusive or strict comparison and membership restriction. A waived zero fee can change eligibility without changing price.

Search keeps the fee fixed and tries the current and opposite membership states, current coupon, ₹1 and ₹0, and values adjacent to both threshold crossings plus endpoints. It checks at most 49 carts including the original fallback. Every hit is re-evaluated. An unsuccessful bounded search makes no global equivalence claim. Edits clear the chosen reading. Only a real eligibility split can be confirmed.

Saved examples are independent history snapshots, so conflicting decisions can coexist. Replay creates a proposal. Exports include both readings and the chosen expected outcome. Calculations are checked again when loading. This is regression data, not evidence that checkout code already passes it.

## Jira integration and remaining release work

The [issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) uses [requestJira](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestJira/) as the current user. It reads the issue summary and stores each decision under a separate [issue property](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-properties/) named `forkspec.v1.<uuid>`. Only a successful PUT adds a saved row. **Try sample** switches to local data. No Jira property is changed by sample reset.

After authorization for a live test, use an Atlassian developer account and a Jira Cloud development site with installation rights. Install the Forge CLI locally with `npm install --no-save --package-lock=false @forge/cli`. Run `npx forge login`. Copy manifest.example.yml to the ignored manifest.yml, remove the placeholder id line and run `npx forge register` to assign a real app ID, or replace the placeholder with an existing authorized app ID. Keep credentials outside the repository.

Build with `npm run build`, then run `npx forge lint`, `npx forge deploy -e development` and `npx forge install -e development` for Jira on the test site. Grant the declared read and write scopes. Open an editable issue with the sample summary in the new issue view, launch ForkSpec from the issue actions, confirm a decision, reopen and verify it on that issue only. Check with a second authorized user and verify sample isolation before distribution.

The template and mocked REST contract have been checked locally. Live installation, iframe behavior, permissions and persistence need a real tenant. Issue properties are visible and editable to appropriately authorized callers. Never store secrets. History loads one read per property, filters by current issue key and does not migrate records across issue renames. Snapshot confirmation is not a signed approval.

The [Codegeist rules](https://codegeist2026.devpost.com/rules) require a working Forge app, a judge installation link and setup instructions, and a public YouTube demonstration. Keep the demo under five minutes. [Forge distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) and submission remain separate release steps.

## Read-only MCP handoff

Export JSON from Saved examples. Configure an MCP stdio client to launch Node with the absolute path to mcp.js followed by the absolute path to that one JSON file. For example, from the repository root run the following command after placing the export in the ignored exports directory.

```powershell
node mcp.js "./exports/forkspec-SHOP-142.json"
```

The server waits for an MCP client. Call `get_confirmed_examples` with `{"issueKey":"SHOP-142"}`. It returns the source (sample or Jira), inputs, confirmed rule, expected result and timestamp. It skips other keys, proposals and inconsistent calculations. The snapshot is user-supplied data and has no live Jira connection. Re-export to update it. Keep exports private.

Inter is bundled locally through Fontsource. Icons use Lucide. The brand mark and parcel illustration are original SVGs.
