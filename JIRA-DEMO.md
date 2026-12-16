# Jira Cloud demo and central handoff

**Local verification only.** The production build uses the Forge bridge and opens the real issue by default. No localhost, tunnel, API token, external AI key or sample server is required in Jira. Rovo supplies the conversational AI. The two GET actions supply calculations and Jira evidence. There is no simulated AI reply.

## Central setup

1. Use Node 24 and the centrally installed Forge CLI. Run `npm ci` and `npm run build` in this repository. Only the compiled dist directory is a Custom UI resource. The backend handlers live in src/index.js.
2. Central setup owns registration and deployment. The registered, ignored manifest.yml already matches manifest.example.yml except for the real app ID. Preserve that ID. On a fresh checkout, central setup must restore the registered manifest before deployment. Use the same environment for the panel, functions and agent.
3. Run Forge lint, deploy to development, then install on the Jira Cloud site or upgrade its existing installation. Review scopes `read:jira-work`, `write:jira-work` and `read:graph:issue:jira`. Confirm site AI access, Rovo availability, app consent and a test user who can browse and edit the issues. Installation and live requests remain unverified.
4. Verify the panel and Rovo agent before any distribution. Preserve a separate unlicensed judge installation as described in MARKETPLACE.md.

## First minute in Jira

Create two editable synthetic stories with the summary **Free shipping on orders of ₹1,000 or more**. Link them with **relates to**. Use the actual issue keys everywhere below.

1. On the earlier story, open **Apps → ForkSpec** from the issue action bar in the new issue view. Choose A with the default cart, then **Save example → Confirm Jira save**. Reopen and check Saved examples.
2. Open the second story's ForkSpec panel. Confirm the header says Jira and shows the second key. Under **Linked decisions** look for the earlier key. Its ₹900 decision disagrees with B on the same cart. Graph ingestion may lag. Unavailable and partial states are inconclusive.
3. Click **Ask ForkSpec in Rovo** to launch **ForkSpec Decision Guide** with the current cart and rule settings. If necessary, open **Rovo Chat → Agents** and search for that name. Send the following prompt, replacing the example keys.

> For SHOP-142, call compare-shipping with subtotal 1100, coupon 200, shipping 50 and threshold 1000. Check confirmed-examples on SHOP-142 and linked SHOP-118. Show both totals, explain any conflict on this cart and ask me which eligibility check to use. Do not save.

4. Expect an explanation of checks at ₹1,100 and ₹900, producing ₹900 and ₹950. Verify actual action invocations in Rovo or Forge logs. A fluent answer alone is insufficient. Try coupon 0 and check that the agent separates the equal current receipts from any generated witness.
5. Return to the panel. Choose B, inspect the linked warning, cancel once, then explicitly confirm. Reload the issue. The accepted example should now appear under Saved examples. The agent has no write action.

## Atlassian MCP smoke test

The [Rovo MCP tutorial](https://developer.atlassian.com/platform/forge/read-jira-issues-with-a-rovo-mcp-tool/) describes the Connected apps tool picker and third-party client consent. After installation, use **Rovo Studio → Agents → Create agent → Tools → Add tools → Connected apps → ForkSpec → Get confirmed shipping examples** or the authorized Atlassian MCP client for this app. Verify tool discovery and an actual invocation with `{"issueKey":"SHOP-142"}` using the real saved key. Expect INR, a confirmed after-discount rule, ₹50 shipping and ₹950 total. Changing a draft must leave this output unchanged.

The Forge tool reads up to ten matching properties in Jira's returned order. Partial means capped, invalid or inaccessible records. Missing consent or issue access returns unavailable, never an elevated retry. The separate stdio tool in README reads exported snapshots only.

## Live proof still required

- Capture actual issue context, agent selection and invocation, computed reply, canceled save, confirmed Jira write and reload.
- Capture the [curated hierarchy query](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) result and conflicting linked decision. The [bridge](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/) reads up to five same-site linked or blocking items, then up to five matching properties each as the user. Only same-threshold cart replays count. No raw Cypher or query registration is needed.
- With a user who cannot see the earlier issue, verify no hidden keys or data appear. Test missing AI consent and disabled Graph access. The manual panel should still work when the base issue is accessible. If the user lacks Edit Issues the [issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) button may be absent.
- Capture MCP discovery and response from the Atlassian server, including a denied user. Confirm [Rovo sidebar launch](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) and [agent action wiring](https://developer.atlassian.com/platform/forge/build-a-jira-issue-analyst-rovo-agent/) in the target tenant. Local mocks cannot establish any of these live claims.
