import { policies, boundaries, suite } from "./policies.js";
export function policyView(root, story, back, kind, limit) {
  const spec = policies[kind];
  root.innerHTML = `<article class="panel policy"><div class="row"><button class="outline" id="backShip">← Shipping</button><select aria-label="Policy family" id="family"><option value="refund">Refund window</option><option value="seats">Seat limit</option></select></div>
 <p id="policyStory"></p><h1>${spec.question}</h1>
 <p>${kind === "refund" ? "Purchase is day 0. Count whole days and include the final day." : "Check one new signup against the current team size."}</p>
 <div class="policyFields"><label>${spec.limit}<input type="number" id="limit" min="1" max="9999" value="${limit ?? spec.defaults[0]}"></label><label>${spec.variable}<input type="number" id="offset" min="1" value="${Math.min(limit ?? 9999, spec.defaults[1])}"></label></div>
 <div id="matrix" aria-live="polite"></div><div id="handoff"></div></article>`;
  const get = (id) => root.querySelector("#" + id);
  get("policyStory").textContent = story;
  get("backShip").onclick = back;
  get("family").value = kind;
  get("family").onchange = (e) => policyView(root, story, back, e.target.value);
  function draw() {
    const n = get("limit").valueAsNumber,
      k = get("offset").valueAsNumber;
    get("handoff").replaceChildren();
    let rows;
    try {
      rows = boundaries(kind, n, k);
    } catch (error) {
      get("matrix").textContent = error.message;
      return;
    }
    const first = rows.find((r) => r.results[0] !== r.results[1]);
    get("matrix").innerHTML =
      `<h2>First disagreement · ${spec.unit} ${first.value}</h2>
  <table><thead><tr><th>${spec.unit}</th><th>${spec.first}</th><th>${spec.second}</th></tr></thead>
  <tbody>${rows.map((r) => `<tr class="${r.results[0] !== r.results[1] ? "split" : ""}"><th>${r.value}</th>${r.results.map((v) => `<td>${v ? spec.yes : spec.no}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <div class="policyFields"><button class="outline" id="rule0">Choose A · ${spec.first}</button><button class="outline" id="rule1">Choose B · ${spec.second}</button></div>
  <p>Local comparison only. Shipping history and Rovo stay separate.</p>`;
    for (const i of [0, 1])
      get("rule" + i).onclick = () => {
        for (const j of [0, 1])
          get("rule" + j).setAttribute("aria-pressed", i === j);
        get("handoff").innerHTML =
          `<button id="testFile" class="primary">Download ${rows.length} regression cases</button><p>Export a named function <code>${kind}(input)</code> from <code>policy.mjs</code> next to the test. Return true to ${spec.yes.toLowerCase()}. Run <code>node --test ${kind}.test.mjs</code>.</p><details><summary>Inspect generated tests</summary><pre></pre></details>`;
        const code = suite(kind, n, k, i);
        get("handoff").querySelector("pre").textContent = code;
        get("testFile").onclick = () => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([code], { type: "text/javascript" }),
          );
          a.download = kind + ".test.mjs";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        };
      };
  }
  get("limit").oninput = get("offset").oninput = draw;
  draw();
}
