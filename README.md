# ForkSpec

**Does a ₹1,100 cart still qualify for free shipping after a ₹200 coupon?** The story says “Free shipping on orders of ₹1,000 or more.” Two reasonable implementations charge different totals.

![ForkSpec compares ₹900 and ₹950 totals for the same cart under two free shipping rules](docs/images/checkout.png)

## Turn a disagreement into a test

1. Open **Shipping**. Reading A checks the original ₹1,100 subtotal. Reading B checks the discounted ₹900 subtotal and adds ₹50 shipping.
2. Set the coupon to zero. Both readings agree. Select **Find a counterexample** to find a cart that exposes the difference again.
3. Choose **B** and select **Save example**. The saved record captures the inputs, the rule and the expected ₹950 receipt. Replay it in the workspace or export it as JSON.

![Saved example for SHOP-142 showing the confirmed rule, ₹50 shipping and ₹950 total](docs/images/decision.png)

## Check the implementation

The bundled example confirms **A** at ₹900. Run it against both checkout implementations.

```sh
node regression/demo.js before regression/confirmed.json
node regression/demo.js after regression/confirmed.json
```

The first run matches ₹900 and exits with code 0. The second charges ₹950 and exits with code 1. Substitute the JSON export from the **B** walkthrough above and the results reverse.

To test your own checkout, select **Saved examples → Export JSON** and pass the file to the runner from a Node module at the repository root.

```js
import { runExport } from "./regression/runner.js";
import { checkout } from "./my-checkout.js";

process.exitCode = await runExport("./exports/forkspec-SHOP-142.json", checkout);
```

Your function receives `{ threshold, cart: { subtotal, coupon, shipping, member } }` and returns `{ eligible, shipping, total }`. The runner compares that result with each saved receipt. Amounts are whole rupees.

## Work from Jira

Open **Compare shipping with ForkSpec** on a Jira issue. **Ask Rovo** opens **ForkSpec Decision Guide** with the current cart and rules. Review linked decisions, compare their outcomes and confirm a reading. ForkSpec saves each confirmed shipping example as a separate Jira issue property and checks linked issue titles through Teamwork Graph.

For an MCP client, run `node mcp.js "./exports/forkspec-SHOP-142.json"` and call `get_confirmed_examples` with `{"issueKey":"SHOP-142"}`.

[Configure the Jira panel and try the Rovo workflow](JIRA-DEMO.md)

## Run locally

```sh
npm ci
npm run dev
```

Open [the sample workspace](http://127.0.0.1:5173/). Try **Refund window** to compare purchase and delivery dates, or **Seat limit** to explore which users count toward a cap. Both let you download Node tests for your own `policy.mjs`.

Run `npm test` for unit tests and `npm run e2e` for the production build and browser suite.
