# Marketplace preparation · private draft

No submission, review ticket, live listing or distribution link exists from this work.

## Distribution decision

The [Codegeist rules](https://codegeist2026.devpost.com/rules) require a working judge installation link. The Marketplace bonus separately requires a public listing or a submitted listing's review ticket. The rules allow one grand prize and one bonus prize per submission.

**Preserve judge access.** [Atlassian distribution guidance](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) says apps with licensing or submitted for Marketplace listing cannot use install-link sharing. Central setup should maintain separate unlicensed judge and Marketplace registrations from the same tested commit. Verify the judge link independently after listing submission and confirm the evidence mapping with the organizers. Never assume an old link will work.

## Listing copy for review

**ForkSpec for Jira**

Turn ambiguous shipping requirements into checkout examples your team can test.

**Compare the same order twice.** A coupon drops a ₹1,100 cart below the free shipping minimum. See exactly why one implementation charges ₹900 and another charges ₹950. Edit the threshold, timing and membership rules.

**Review earlier decisions.** Replay confirmed examples from linked Jira work items. See which proposal changes a customer's outcome on the same cart. Ask ForkSpec Decision Guide in Rovo to explain the trade-off.

**Give developers a regression case.** Confirm the rule on the issue. Developers can retrieve the chosen policy, inputs and expected result through an Atlassian MCP tool or a JSON export.

Designed for software teams working on free shipping in whole Indian rupees. Jira Cloud issue editing permissions are required. AI features depend on Rovo availability. Graph coverage depends on accessible links and platform availability. This version supports shipping policies only.

## Readiness checklist

- [x] Local Forge template validation, production resource build, mocked host and action contracts. No third-party runtime fetches by application code.
- [ ] Confirm publisher identity, Developer Space, app name and trademark compliance. Choose pricing and review the [Forge listing process](https://developer.atlassian.com/platform/marketplace/listing-forge-apps/). Do not add licensing to the judge build.
- [ ] Publish approved support contact, documentation, terms, privacy policy, vulnerability reporting channel and service expectations. No provisional contact details should go live.
- [ ] Review the [Privacy and Security tab](https://developer.atlassian.com/platform/marketplace/security-privacy-tab/) and [security questionnaires](https://developer.atlassian.com/platform/marketplace/app-security-questionnaires/). Document customer deletion, incident handling, data residency, and any personal-data obligations. Test cleanup before claiming uninstall erases properties.
- [ ] Explain data handling. Jira properties contain issue key, summary, both rules, cart, selected result, timestamp and UUID. Issue editors can alter them. Validation recomputes results but does not authenticate approvals. No secret data belongs in examples. Rovo sees issue keys, policies and amounts. Consenting MCP clients can receive confirmed examples. Browser samples and downloaded exports are separate user-controlled copies.
- [ ] Address pilot limits before broad rollout. Check property volume, moved issues, conflicting historical decisions, retention and deletion controls, accessibility, narrow panels, failure handling and restricted projects.
- [ ] Capture actual Jira screenshots showing side-by-side receipts, a linked conflict and a saved example. Include real agent and MCP footage with synthetic issues. Check branding rights and remove site/user identifiers.
- [ ] Central owner to verify production build, install and upgrade behavior, scope justifications, Rovo access, Graph availability and compatibility with Marketplace requirements. Complete the [listing workflow](https://developer.atlassian.com/platform/marketplace/onboarding-hub/launch/create-your-marketplace-listing-and-link-your-forge-app/) only after authorization.
- [ ] Record the listing URL or review ticket, judge install link, corresponding app IDs and tested commit privately. Verify all live bonus evidence against the current rules before submitting.

## Review against the five equally weighted judging criteria

| Criterion | What a judge can check | Remaining evidence |
| --- | --- | --- |
| Technological implementation | Change the coupon, generate a counterexample, confirm it, reopen and retrieve the recorded total through MCP. | Show the actual installation, actions and readback with a second user. |
| Design | Both receipts, choice and evidence fit a 490px local panel. The issue action avoids searching below attachments. | Check actual host clipping, long summaries and Rovo sidebar visibility. |
| Potential impact | A PM resolves a specific ₹50 checkout discrepancy before implementation. Developers receive the decision as regression data. | Demonstrate on an unfamiliar story. Do not extrapolate revenue or time savings. |
| Innovation and idea | Search finds a concrete distinguishing input. Replay exposes a contradiction on the same linked cart even if the open cart agrees. | Show a true convergence control and a verified Graph source. |
| Presentation | Start from the issue, show the price gap, ask Rovo, then confirm and replay. | Record the live end-to-end run and prepare the public video under five minutes. |

## Bonus evidence and listing assets

- **Best Agents.** Show the installed rovo:agent calling both read actions with an unseen cart. A prefilled sidebar alone does not demonstrate a tool invocation.
- **Atlassian MCP.** Show confirmed-examples discovered through rovo:mcp on Atlassian's server. Include one allowed and one denied read. The optional local stdio server cannot prove this bonus.
- **Teamwork Graph.** Show a positive graph_success count and the Teamwork Graph source label together with a replayable linked decision. Jira fallback is useful to customers but insufficient proof.
- **Marketplace.** Capture the review ticket or published listing after authorized submission. This private draft alone does not qualify.

Suggested screenshot captions are “See where the same coupon changes delivery costs”, “Check a proposed rule against an earlier Jira decision” and “Give engineering a confirmed checkout example”. Use real tenant screenshots with synthetic stories. Include the issue action and in-panel Ask Rovo entry, and describe the explicit manual setup for unrecognized summaries.
