# Jira Cloud demo and central handoff

**Local verification only.** The production build uses the Forge bridge and opens the real issue by default. No localhost, tunnel, API token, external AI key or sample server is required in Jira. Rovo supplies the conversational AI. The two GET actions supply calculations and Jira evidence. There is no simulated AI reply.

## Central setup

1. Use Node 24 and the centrally installed Forge CLI. Run `npm ci` and `npm run build` in this repository. Only the compiled dist directory is a Custom UI resource. The backend handlers live in src/index.js.
2. Central setup owns registration and deployment. The registered, ignored manifest.yml retains its existing app ID. Both manifests include `app.rovo` discovery metadata with the tag `forkspec`. Keep it alongside `app.runtime`. No new scopes. Preserve the current ID. On a fresh checkout, central setup must restore the registered manifest before deployment. Use the same environment for the panel, functions and agent.
3. Run Forge lint, deploy to development, then install on the Jira Cloud site or upgrade its existing installation. Review scopes `read:jira-work`, `write:jira-work` and `read:graph:issue:jira`. Confirm site AI access, Rovo availability, app consent and a test user who can browse and edit the issues. The central owner must redeploy this revision and verify live requests.
4. Verify the panel and Rovo agent before any distribution. Preserve a separate unlicensed judge installation as described in MARKETPLACE.md.

Central setup reported that Forge CLI 16.2.0 remote-backed lint and deployment passed with `app.rovo` in a scratch copy. The standalone `@forge/manifest` 13.11.0 schema still rejects that field. Local tests assert its exact contents and validate the remaining template separately. Central setup should lint and deploy the full registered manifest and verify discovery on the target site.

## First minute in Jira

**Prepared tenant.** Open SHOP-1 and look for the prior decision on SHOP-2. The central owner reports 12 groups of four stories and 36 saved examples. Those are setup details, not independent evidence or code dependencies. Check the current key, amounts and linked result before recording. Do not add duplicate examples just to stage the demo.

**Clean site.** Start from any editable Jira work item. Use **••• → Compare shipping with ForkSpec** to avoid scrolling to the [issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/). The [issue action](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-action/) opens a large modal. The panel remains available through **Apps → ForkSpec** near the bottom of the issue. Both use the same resource and issue properties. Reopen after switching surfaces to reload the saved history.

The app tests free shipping only. A deterministic parser looks for one INR amount in a free shipping or delivery summary. It does not read descriptions or use AI to extract rules. On an unrelated or ambiguous story, enter a minimum or choose **Use ₹1,000 example**. The numbers are illustrative. Only confirm on an appropriate test issue. The separate **Try sample** mode never writes to Jira.

1. On a fresh site, create two synthetic issues titled **Free shipping on orders of ₹1,000 or more** and link them with **relates to**. On the earlier issue choose A, save and explicitly confirm. Reopen **Saved** and verify ₹900. A single issue also works without linked evidence.
2. On the second issue compare both receipts, expand the evidence row and try the linked cart. At ₹1,100 less ₹200, proposal B adds ₹50. An earlier A decision conflicts with B. Only **Teamwork Graph** proves the Graph route. **Jira links** identifies the fallback. A missing or incomplete check cannot prove agreement.
3. Click **Ask Rovo**. Verify the real ForkSpec Decision Guide receives the active issue, policy, amounts and relevant linked keys. If a modal hides chat, use the inline panel or open **Rovo Chat → Agents → ForkSpec Decision Guide**. Replace the keys below on a fresh site.

> For SHOP-1, call compare-shipping with subtotal 1100, coupon 200, shipping 50 and threshold 1000. Check confirmed-examples on SHOP-1 and linked SHOP-2. Show both totals, explain any conflict on this cart and ask me which eligibility check to use. Do not save.

4. Check action invocations. The receipts should show ₹900 and ₹950. From **Edit cart** set coupon to zero. Both totals become ₹1,100. Use **Find a split** to generate a separating witness. Test another minimum such as ₹2,345 or edit the right rule to require membership. Restore the opening values before recording a decision.
5. Choose B, review any linked warning and cancel once. On a disposable test issue, confirm. The app reads back the exact property before reporting verification. Reopen **Saved**, replay the record and verify it from a second authorized user. If verification fails after a successful PUT, check history before retrying. Rovo has no write action.

## Show the regression risk

On SHOP-1, expand **Prior decisions**. The two counts compare both proposals against the same denominator of visible, verified examples on this issue and linked issues. A different threshold excludes an example entirely. Each example keeps its saved membership, coupon, subtotal and fee. A changed eligibility decision counts even when both totals are equal. The counts describe compatibility with history. The PM decides which rule should apply.

Choose B. Look for the warning on the decision and the highlighted failing cart before opening the save dialog. Verify SHOP-2 in the expanded list. If several records fail, the compact line shows one example. Set the open coupon to zero, then **Replay** a failure. The receipts should diverge again using the saved inputs and today's proposed rules. On a clean issue with no comparable records, there should be no pass scores.

The central owner reported Graph count 3 and a Rovo check of SHOP-2 from SHOP-1, plus a successful split and Jira readback on SHOP-43, on the previous 2.1.0 deployment. Retest this revision separately. SHOP-43 previously displayed Jira links because the empty Graph result triggered a second lookup that replaced its label. It now retains **Teamwork Graph · 0 links**. If the second lookup returns links it appends **Jira links used**. Partial means coverage is incomplete.

## Atlassian MCP smoke test

The [Rovo MCP tutorial](https://developer.atlassian.com/platform/forge/read-jira-issues-with-a-rovo-mcp-tool/) describes the Connected apps tool picker and third-party client consent. After installation, use **Rovo Studio → Agents → Create agent → Tools → Add tools → Connected apps → ForkSpec → Get confirmed shipping examples** or the authorized Atlassian MCP client for this app. Verify tool discovery and an actual invocation with `{"issueKey":"SHOP-1"}` using the real saved key. Expect INR, a confirmed after-discount rule, ₹50 shipping and ₹950 total. Changing a draft must leave this output unchanged.

The Forge tool reads up to ten matching properties in Jira's returned order. Partial means capped, invalid or inaccessible records. Missing consent or issue access returns unavailable, never an elevated retry. The separate stdio tool in README reads exported snapshots only.

## Live proof still required

- Capture actual issue context, agent selection and invocation, computed reply, canceled save, confirmed Jira write and reload.
- Capture the [curated hierarchy query](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) result and conflicting linked decision. The [as-user Forge backend](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/) reads up to five same-site linked or blocking items, then up to five matching properties each as the user. Only same-threshold cart replays count. No raw Cypher or query registration is needed.
- With a user who cannot see the earlier issue, verify no hidden keys or data appear. Test missing AI consent and disabled Graph access. The manual panel should still work when the base issue is accessible. If the user lacks Edit Issues the [issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) button may be absent.
- Capture MCP discovery and response from the Atlassian server, including a denied user. Confirm [Rovo sidebar launch](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) and [agent action wiring](https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent/) in the target tenant. Local mocks cannot establish any of these live claims.

## Graph diagnostics for central retest

The Custom UI invokes linkedIssues with no arguments. Its [resolver](https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/) derives the site and issue from context, calls the supported as-user API and awaits response.json(). The hierarchy query requests LINKED, BLOCKS and BLOCKED_BY, only selecting IDs and pagination. The same user's Jira permissions govern issue property reads. No as-app retry occurs.

Look for graph_success or graph_partial and a same-site ID count. A count of zero or missing Graph data triggers a separate [Jira issue-link](https://developer.atlassian.com/cloud/jira/platform/issue-linking-model/) read. It accepts inward and outward links. A successful fallback must never be counted as successful Graph evidence. Both paths are limited to five candidate links. If access to both fails, the UI says unavailable.

Failure reasons are graph_context_missing, graph_transport_error, graph_http_error, graph_invalid_json, graph_query_error and graph_missing_connection. Share just the reason, HTTP status, allowlisted GraphQL code and structural path. Unknown codes become OTHER. No issue content, IDs, query variables, headers, messages or raw exceptions are logged by the resolver. No resolver event suggests checking module wiring and installation first. Live root cause remains unconfirmed.
