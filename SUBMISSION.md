# ForkSpec · Apps for Software Teams

**Which checkout rule would break a promise we already made?**

“Free shipping on orders of ₹1,000 or more.” A ₹200 coupon drops a ₹1,100 cart below the minimum. Does the customer pay ₹900 or ₹950?

ForkSpec tests both readings against saved decisions on the current and linked Jira issues. A PM can replay a failure, ask Rovo to explain it and give engineering a confirmed regression example.

## First-minute critique · recording notes

Opening on price edits risks a calculator demo. Start with the broken promise. Make the receipts agree, then replay the historical failure. Say “one of three examples,” never “one in three customers.”

## 90-second shot list · prepared Jira site

| Seconds | Screen and narration |
| --- | --- |
| 0–10 | Open SHOP-1. Frame **Prior decisions** with both receipts. “A keeps all three examples. B breaks one. Which promise would change?” |
| 10–22 | Choose B. Show the warning and SHOP-2. Checking before the coupon gives ₹900. Checking after adds ₹50. |
| 22–36 | **Edit cart** → coupon 0. Both receipts show ₹1,100. “This cart hides the problem.” Click **Replay** on the SHOP-2 failure. |
| 36–49 | In the issue panel click **Ask Rovo**. Show the actual Decision Guide response checking SHOP-2. “Rovo explains the evidence. The PM chooses the policy.” |
| 49–59 | Cut to an unrelated issue. Show **Set the shipping minimum**. No receipts or inferred policy. Leave without saving. |
| 59–73 | On SHOP-43 show the ₹1,999 threshold with the original cart. Click **Find a split**. The new ₹1,999 cart produces ₹1,799 versus ₹1,849. |
| 73–90 | Show the verified save if recorded and **Saved → Export JSON**. Cut to the labeled local SHOP-142 fixture. Run both adapters on it. “The wrong checkout charges ₹50 extra and fails the test.” |

## Evidence and implementation

The live tester reported **A breaks 0/3, B breaks 1/3** on SHOP-1 in 2.2.0. Earlier live checks returned three Graph links, verified SHOP-2 through Rovo, and verified a saved example on SHOP-43. The unrelated-story control passed locally with “Update profile settings.” These are synthetic cases. The [optional Node check](README.md#run-a-saved-decision-against-checkout) caught the wrong shipping policy locally on a sample export. The two adapters illustrate a developer handoff. Neither represents a production checkout.

Forge tests discount timing, threshold inclusivity and membership across up to 49 whole-INR carts. An independent check covered 448 rule-pair and threshold combinations. Replay preserves each saved cart and excludes different thresholds. A break means eligibility changes, even at zero shipping cost. History tests compatibility, never correctness. Jira saves require confirmation and a matching property readback.

## Judge test · fresh Jira Cloud site

1. Install via the supplied judge link as site admin. Grant requested scopes. Use an account able to browse, edit and link issues. Rovo needs site access and consent. No local server, seed data or external AI key is required.
2. Create two stories titled **Free shipping on orders of ₹1,000 or more**. Link them with **relates to**. On the first, open **••• → Compare shipping with ForkSpec** or **Apps → ForkSpec**. Stay in Jira mode.
3. Keep the default cart. **Choose A → Save example → Confirm Jira save**. Reopen **Saved** and check ₹900.
4. Open the second story. Once the link is visible, expect **A breaks 0/1** and **B breaks 1/1**. Choose B, inspect the warning, cancel and replay the first story's cart. If indexing lags, reopen and check the source label.
5. Try an unrelated summary, then a separate story titled **Free delivery from INR 1,999**. Repeat the two alternate shots above. A single issue works without links.

## Bonus evidence and limits

- **Best Agents.** The Forge Rovo agent calls read-only calculation and confirmed-example actions. It cannot save. A deterministic parser reads one INR amount from the shipping summary only.
- **Teamwork Graph.** A user-scoped hierarchy query checks up to five linked or blocking issues and five properties each. Jira fallback is labeled separately. Partial access limits coverage.
- **Atlassian MCP.** The `rovo:mcp` tool `confirmed-examples` reads up to ten matching properties for an issue key. Live Atlassian server discovery and invocation still need proof. Local export tests do not establish that.
- **Marketplace.** Draft only. A published listing or submitted review ticket is required.

Before submission, add the tested judge installation link and public YouTube video. Select only supported bonus claims under the [official rules](https://codegeist2026.devpost.com/rules).
