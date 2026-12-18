import { detectPolicy } from "./policies.js";
import { policyView } from "./policyView.js";
import { testProposals } from "./linked.js";
import "@fontsource-variable/inter";
import "./style.css";
import {
  createElement,
  RotateCcw,
  ShoppingCart,
  GitFork,
  ListChecks,
  ChevronDown,
  MessagesSquare,
  Search,
  Bookmark,
  Check,
  ArrowRight,
  X,
  SlidersHorizontal,
  Download,
  CircleCheck,
  FlaskConical,
} from "lucide";
import { sample, compare, search, confirm, parseThreshold } from "./domain.js";
import { localStore, jiraStore } from "./storage.js";

const $ = (id) => document.getElementById(id);
const icon = (shape, size = 17) =>
  createElement(shape, {
    width: size,
    height: size,
    "stroke-width": 1.9,
    "aria-hidden": "true",
  }).outerHTML;
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const money = (n) => "₹" + n.toLocaleString("en-IN");
const title = (r) =>
  r.timing === "before" ? "Before discount" : "After discount";
const operator = (r) => (r.inclusive ? "≥" : ">");
const ruleText = (r, t) =>
  title(r) +
  " · " +
  operator(r) +
  " " +
  money(t) +
  " · " +
  (r.membersOnly ? "Members only" : "All shoppers");
const letter = (i) => (i ? "B" : "A");
let manual = false,
  origin = "Test cart",
  historyIssue = "",
  store,
  records = [],
  links = { status: "loading", examples: [] },
  s,
  choice = null,
  busy = false;
const inForge = import.meta.env.MODE === "jira";
function dialog(heading, body, action, callback) {
  const modal = $("modal");
  modal.innerHTML =
    '<div class="row"><h2>' +
    heading +
    '</h2><button aria-label="Close" id="close">' +
    icon(X) +
    "</button></div>" +
    body +
    '<div class="actions"><button id="cancel">Cancel</button><button class="primary" id="apply">' +
    action +
    "</button></div>";
  $("close").onclick = $("cancel").onclick = () => modal.close();
  $("apply").onclick = () => {
    callback();
    modal.close();
  };
  modal.showModal();
}
function tab(name) {
  for (const id of ["workspace", "saved"])
    $(id).setAttribute("aria-current", id === name ? "page" : "false");
}
function amount(key, label, n) {
  return (
    '<label class="field">' +
    label +
    '<span class="input"><span>₹</span><input id="' +
    key +
    '" aria-label="' +
    label +
    '" type="number" min="0" max="999999" step="1" value="' +
    (Number.isFinite(n) ? n : "") +
    '"></span></label>'
  );
}
function currentStory() {
  return store.sample && Number.isFinite(s.threshold)
    ? {
        ...store.story,
        summary:
          "Free shipping on orders of " + money(s.threshold) + " or more",
      }
    : store.story;
}
function story() {
  if (!store.sample)
    return `<section class="jiraStory">
    <div class="row"><div class="key">${icon(Bookmark, 14)}${esc(store.story.key)} · <select id="jiraPolicy" aria-label="Policy family"><option value="shipping">Shipping</option><option value="refund">Refund window</option><option value="seats">Seat limit</option></select></div>
    <button id="ask" class="primary" title="Open ForkSpec Decision Guide in Rovo">${icon(MessagesSquare, 16)} Ask Rovo</button></div>
    <h1 id="summary">${esc(store.story.summary)}</h1>
    <p id="agentStatus" role="status"></p>
    ${historyIssue ? '<p role="alert">' + esc(historyIssue) + "</p>" : ""}
  </section>`;
  return (
    '<section class="story"><div><div class="key">' +
    icon(Bookmark, 15) +
    esc(store.story.key) +
    " <span>/</span> " +
    'Sample Jira story</div><h1 id="summary">' +
    esc(currentStory().summary) +
    '</h1><p>Does the order qualify before or after the coupon is applied?</p></div><img src="./parcel.svg" alt=""></section>'
  );
}
function showPolicy(kind, limit) {
  tab("workspace");
  policyView(
    $("app"),
    store.sample
      ? "Practice policy"
      : store.story.key + " · " + store.story.summary,
    workspace,
    kind,
    limit,
  );
}
function workspace() {
  tab("workspace");
  $("app").innerHTML =
    (store.sample
      ? '<div class="families"><strong>Shipping</strong><button id="refund">Refund window</button><button id="seats">Seat limit</button></div>'
      : "") +
    story() +
    '<div class="layout">' +
    (store.sample
      ? ""
      : '<details id="cartEditor"><summary><span id="cartLine"></span><b>Edit cart ' +
        icon(ChevronDown, 14) +
        "</b></summary>") +
    '<aside class="panel"><h2>' +
    icon(ShoppingCart, 20) +
    " Test cart</h2>" +
    amount("subtotal", "Cart subtotal", s.cart.subtotal) +
    amount("coupon", "Coupon discount", s.cart.coupon) +
    amount("shipping", "Shipping fee", s.cart.shipping) +
    '<label class="member">Store member<input type="checkbox" role="switch" id="member" ' +
    (s.cart.member ? "checked" : "") +
    '></label><div class="line"></div>' +
    amount("threshold", "Free shipping threshold", s.threshold) +
    '<button class="outline" id="find">' +
    icon(Search) +
    " Find a counterexample</button>" +
    (store.sample
      ? '<div role="status" id="hint"></div></aside>'
      : '</aside></details><div role="status" id="hint"></div>') +
    '<section class="comparison"><div class="row heading"><h2>' +
    icon(GitFork, 21) +
    (store.sample ? " Compare readings" : " Proposed rules") +
    '</h2><span id="delta" role="status"></span></div>' +
    '<div id="cards"></div><section class="panel" id="links" aria-label="Prior decision tests"></section><section id="decision" class="panel"></section></section></div>';
  if (!store.sample)
    $("jiraPolicy").onchange = (e) => showPolicy(e.target.value);
  else
    for (const kind of ["refund", "seats"])
      $(kind).onclick = () => showPolicy(kind);
  if (!store.sample && !Number.isFinite(s.threshold))
    $("cartEditor").open = true;
  for (const key of ["subtotal", "coupon", "shipping", "threshold", "member"])
    $(key).oninput = () => {
      if (key === "threshold") s.threshold = $(key).valueAsNumber;
      else
        s.cart[key] = key === "member" ? $(key).checked : $(key).valueAsNumber;
      if (key === "threshold") manual = true;
      else origin = "Edited cart";
      changed();
    };
  if ($("ask"))
    $("ask").onclick = async () => {
      const status = $("agentStatus");
      try {
        await store.ask(s, links);
      } catch {
        status.textContent =
          "Rovo unavailable. Open Rovo Chat and find ForkSpec Decision Guide, or continue manually.";
      }
    };
  $("find").onclick = () => {
    const hit = search(s);
    if (hit.cart) {
      s.cart = hit.cart;
      origin = "Search result";
      choice = null;
      workspace();
    }
    $("hint").textContent = hit.cart
      ? "Found a split in " + hit.checked + " check(s). Cart updated."
      : "No split in " + hit.checked + " boundary cases. Try changing a rule.";
  };
  render();
}
function changed() {
  $("summary").textContent = currentStory().summary;
  choice = null;
  $("hint").textContent = "";
  render();
}
function edit(i) {
  const r = s.rules[i];
  function select(id, label, options, value) {
    return (
      '<label class="field">' +
      label +
      '<select id="' +
      id +
      '">' +
      options
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (k === value ? "selected" : "") +
            ">" +
            v +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  dialog(
    "Edit reading " + letter(i),
    select(
      "timing",
      "Check the subtotal",
      [
        ["before", "Before discount"],
        ["after", "After discount"],
      ],
      r.timing,
    ) +
      select(
        "inclusive",
        "Threshold",
        [
          ["yes", "At least (≥)"],
          ["no", "More than (>)"],
        ],
        r.inclusive ? "yes" : "no",
      ) +
      select(
        "audience",
        "Eligible shoppers",
        [
          ["all", "All shoppers"],
          ["members", "Members only"],
        ],
        r.membersOnly ? "members" : "all",
      ),
    "Apply rule",
    () => {
      s.rules[i] = {
        timing: $("timing").value,
        inclusive: $("inclusive").value === "yes",
        membersOnly: $("audience").value === "members",
      };
      changed();
    },
  );
}
function card(result, i, differs) {
  if (!store.sample) {
    const r = s.rules[i],
      selected = choice === i;
    return `<article class="panel reading ${i ? "b" : "a"}${selected ? " selected" : ""}">
      <div class="row"><span class="tag"><b>${letter(i)}</b>${title(r)}</span>
      <button class="edit" id="edit${i}" aria-label="Edit reading ${letter(i)}" title="Edit reading ${letter(i)}"><span>Edit</span>${icon(SlidersHorizontal, 13)}</button></div>
      <div class="criteria">${operator(r)} ${money(s.threshold)} · ${r.membersOnly ? "Members only" : "All shoppers"}</div>
      <div class="outcome">${icon(result.eligible ? CircleCheck : X, 15)}${result.passes && !result.eligible ? "Member required" : money(result.basis) + (result.eligible ? " qualifies" : " falls short")}</div>
      <div class="receipt"><div class="row">After coupon<strong>${money(result.net)}</strong></div>
      <div class="row">Shipping<strong>${result.eligible ? "Free" : "+ " + money(result.shipping)}</strong></div>
      <div class="row total">Total<strong>${money(result.total)}</strong></div></div>
      <button id="choose${i}" class="choose" aria-pressed="${selected}" ${differs ? "" : "disabled"}>${selected ? icon(Check, 15) + " Selected" : "Choose"} ${letter(i)}</button>
    </article>`;
  }
  const r = s.rules[i],
    selected = choice === i;
  const condition =
    (r.inclusive ? "At least " : "More than ") + money(s.threshold);
  return (
    '<article class="panel reading ' +
    (i ? "b" : "a") +
    (selected ? " selected" : "") +
    '"><div class="row"><span class="tag"><b>' +
    letter(i) +
    '</b> Proposed</span><button class="edit" id="edit' +
    i +
    '" aria-label="Edit reading ' +
    letter(i) +
    '">' +
    icon(SlidersHorizontal, 15) +
    " Edit</button></div>" +
    "<h3>" +
    title(r) +
    '</h3><div class="criteria">' +
    condition +
    " · " +
    (r.membersOnly ? "Members only" : "All shoppers") +
    "</div>" +
    '<div class="outcome">' +
    (result.eligible
      ? icon(CircleCheck, 16) + " " + money(result.basis) + " qualifies"
      : icon(X, 16) +
        (result.passes
          ? " Membership required"
          : " " + money(result.basis) + " falls short")) +
    "</div>" +
    '<div class="receipt"><div class="row">Discounted cart<strong>' +
    money(result.net) +
    '</strong></div><div class="row">Shipping<strong>' +
    (result.eligible ? "Free" : "+ " + money(result.shipping)) +
    '</strong></div><div class="row total">Total<strong>' +
    money(result.total) +
    "</strong></div></div>" +
    '<button id="choose' +
    i +
    '" class="choose" aria-pressed="' +
    selected +
    '" ' +
    (!differs ? "disabled" : "") +
    ">" +
    (selected ? icon(Check) + " Selected " : "Choose ") +
    letter(i) +
    "</button></article>"
  );
}
function evidenceSource() {
  if (links.status === "sample") return "Sample links";
  if (links.status === "loading") return "Checking links…";
  if (links.status === "unavailable") return "Links unavailable";
  const source = links.graphEmpty
    ? "Teamwork Graph · 0 links" +
      (links.source === "jira" ? " · Jira links used" : "")
    : links.source === "jira"
      ? links.verifiedTitles
        ? "Jira links · Teamwork Graph verified " +
          links.verifiedTitles +
          (links.verifiedTitles === 1 ? " title" : " titles")
        : "Jira links · Graph unavailable"
      : "Teamwork Graph";
  return source + (links.status === "partial" ? " · Partial" : "");
}

function linkedPanel() {
  const panel = $("links");
  if (!panel) return;
  const { cases, excluded, broken, failures } = testProposals(
    s,
    records,
    links.examples,
  );
  const wasOpen = panel.querySelector("details")?.open;
  const focus =
    choice === null
      ? failures[0]
      : (failures.find((e) => e.against.includes(choice)) ?? failures[0]);
  const current = cases.filter((e) => e.current).length;
  const selectedRisk = choice !== null && broken[choice] > 0;
  panel.classList.toggle("risk", selectedRisk);
  const breakdown = cases.length
    ? broken
        .map(
          (n, i) =>
            `<span class="score ${n ? "broken" : ""}">${letter(i)} breaks ${n}/${cases.length}</span>`,
        )
        .join("")
    : "";
  function outcomeText(r, e) {
    return (
      money(r.total) +
      (e.expected.total === e.results[e.against[0]]?.total
        ? r.eligible
          ? " eligible"
          : " ineligible"
        : "")
    );
  }
  function conflict(e) {
    const i = e.against.includes(choice) ? choice : e.against[0];
    return `<b>${esc(e.issueKey)}</b> expected ${outcomeText(e.expected, e)} · ${letter(i)} gives ${outcomeText(e.results[i], e)}`;
  }
  const headline = cases.length
    ? "Prior decisions"
    : links.status === "loading"
      ? "Checking decisions…"
      : "No comparable examples";
  const label = historyIssue ? "History unavailable · " : "";
  panel.innerHTML = `<details>
    <summary aria-label="Review prior decision tests. ${headline}${cases.length ? `. A breaks ${broken[0]} of ${cases.length}. B breaks ${broken[1]} of ${cases.length}.` : ""}" title="Review tested carts and sources">${icon(ListChecks, 16)}
      <strong>${headline}</strong>${breakdown}${icon(ChevronDown, 16)}</summary>
    <p>${current} on this issue · ${cases.length - current} linked · ${excluded} excluded for a different threshold.</p>
    <p>Each proposal runs on the saved cart. A break means shipping eligibility changed. Past decisions do not determine which rule is correct.</p>
    ${cases
      .map(
        (
          e,
          i,
        ) => `<div class="clash"><strong>${esc(e.issueKey)} · ${e.current ? "This issue" : "Linked"} · ${e.cart.member ? "Member" : "Guest"}</strong>
      <p>${money(e.cart.subtotal)} − ${money(e.cart.coupon)} coupon · ${money(e.cart.shipping)} shipping fee</p>
      <p>${ruleText(e.confirmedRule, e.threshold)} · Expected ${money(e.expected.total)} (${e.expected.eligible ? "eligible" : "ineligible"})</p>
      <p>${e.results.map((r, j) => letter(j) + " " + money(r.total) + (e.against.includes(j) ? " breaks" : " matches")).join(" · ")}</p>
      <button class="edit" id="use${i}" aria-label="Replay ${esc(e.issueKey)} cart ${i + 1}">Replay cart ${icon(ArrowRight, 14)}</button></div>`,
      )
      .join("")}
    </details>
    ${focus ? `<div class="row witness"><span>${conflict(focus)}</span><button id="witness" aria-label="Replay failure from ${esc(focus.issueKey)}">Replay ${icon(ArrowRight, 13)}</button></div>` : ""}
    <div class="source">${label}${evidenceSource()}${excluded ? " · " + excluded + " excluded by threshold" : ""}</div>`;
  panel.querySelector("details").open = Boolean(wasOpen);
  function replay(e) {
    s.cart = { ...e.cart };
    origin = e.issueKey + " cart";
    choice = null;
    workspace();
    $("cartEditor")?.querySelector("summary").focus();
  }
  if (focus) $("witness").onclick = () => replay(focus);
  cases.forEach((e, i) => ($("use" + i).onclick = () => replay(e)));
  const message = $("riskMessage");
  if (message)
    message.textContent = selectedRisk
      ? letter(choice) +
        " breaks " +
        broken[choice] +
        " of " +
        cases.length +
        (cases.length === 1 ? " prior example" : " prior examples")
      : "";
}
function render() {
  if ($("cartLine"))
    $("cartLine").textContent =
      origin +
      " · " +
      (Number.isFinite(s.cart.subtotal) && Number.isFinite(s.cart.coupon)
        ? money(s.cart.subtotal) + " − " + money(s.cart.coupon)
        : "Check amounts") +
      " · " +
      (s.cart.member ? "Member" : "Guest");
  let outcome;
  try {
    outcome = compare(s);
  } catch (error) {
    $("cards").innerHTML =
      !store.sample && !Number.isFinite(s.threshold)
        ? '<section class="unknown"><strong>Set the shipping minimum</strong><p>No single INR free shipping threshold found in the summary. Enter one above, or start with an editable example.</p><button class="outline" id="starter">Use ₹1,000 example</button></section>'
        : '<p role="alert">' + esc(error.message) + "</p>";
    if ($("starter"))
      $("starter").onclick = () => {
        manual = true;
        s = sample();
        origin = "Example cart";
        choice = null;
        workspace();
      };
    $("delta").textContent = $("decision").innerHTML = "";
    $("delta").className = "";
    $("find").disabled = true;
    $("links").innerHTML = "";
    if ($("ask")) $("ask").disabled = true;
    return;
  }
  const { results, delta, differs } = outcome;
  $("find").disabled = false;
  if ($("ask")) $("ask").disabled = false;
  $("delta").className = differs ? "split" : "same";
  $("delta").textContent = delta
    ? money(delta) + " difference"
    : differs
      ? "Eligibility differs · equal totals"
      : "Same outcome";
  $("cards").innerHTML = results.map((r, i) => card(r, i, differs)).join("");
  for (const i of [0, 1]) {
    $("edit" + i).onclick = () => edit(i);
    $("choose" + i).onclick = () => {
      choice = i;
      render();
      $("choose" + i).focus();
    };
  }
  $("decision").innerHTML =
    "<div><strong>" +
    (choice !== null
      ? "Confirm reading " +
        letter(choice) +
        " · " +
        money(results[choice].total)
      : differs
        ? "Which reading is right?"
        : "Both readings agree here") +
    '</strong><span role="status" id="riskMessage"></span><p>' +
    (choice !== null
      ? (store.sample ? "Save locally for " : "Save to Jira issue ") +
        esc(store.story.key) +
        "."
      : differs
        ? "Choose A or B to save a regression example."
        : "Find a counterexample or edit a rule.") +
    '</p></div><button class="primary" id="save" ' +
    (choice === null ? "disabled" : "") +
    ">" +
    icon(Bookmark) +
    " Save example</button>";
  linkedPanel();
  if (!store.sample) {
    const label = manual ? "Manual threshold" : "Threshold from summary";
    $("decision").querySelector("p").textContent =
      label + " · " + money(s.threshold);
    if (!differs) {
      $("save").outerHTML =
        '<button class="outline" id="separate">' +
        icon(Search, 15) +
        " Find a split</button>";
      $("separate").onclick = () => $("find").click();
      return;
    }
  }
  $("save").onclick = store.sample
    ? save
    : () => {
        const warning = testProposals(
          s,
          records,
          links.examples,
        ).failures.filter((e) => e.against.includes(choice));
        dialog(
          "Save to " + esc(store.story.key) + "?",
          "<p>" +
            esc(ruleText(s.rules[choice], s.threshold)) +
            " · Total " +
            money(results[choice].total) +
            "</p><p>This adds a regression example visible to people with issue access.</p>" +
            (historyIssue ? "<p>" + esc(historyIssue) + "</p>" : "") +
            (links.status !== "ok"
              ? "<p>Linked decision check is " +
                esc(links.status) +
                ". Some conflicts may be missing.</p>"
              : "") +
            (warning.length
              ? "<p>Breaks " +
                warning.length +
                (warning.length === 1
                  ? " prior example from "
                  : " prior examples from ") +
                [...new Set(warning.map((e) => esc(e.issueKey)))].join(", ") +
                ". Review the policy before confirming.</p>"
              : ""),
          "Confirm Jira save",
          save,
        );
      };
}
async function save() {
  if (busy) return;
  const record = confirm(
    currentStory(),
    s,
    choice,
    crypto.randomUUID(),
    new Date().toISOString(),
  );
  busy = true;
  document
    .querySelectorAll("button,input")
    .forEach((el) => (el.disabled = true));
  try {
    const saved = await store.save(record);
    if (!store.sample && !saved) {
      choice = null;
      $("hint").textContent =
        "Jira accepted the write, but verification failed. Reopen this issue to check Saved before retrying.";
      return;
    }
    records.unshift(saved ?? record);
    $("count").textContent = historyIssue ? "?" : records.length;
    choice = null;
    historyView(true);
  } catch (e) {
    $("hint").textContent = "Save failed. " + e.message;
  } finally {
    busy = false;
    document
      .querySelectorAll("header button, input")
      .forEach((el) => (el.disabled = false));
    if ($("cards")) render();
  }
}
function historyView(justSaved = false) {
  tab("saved");
  $("app").innerHTML =
    '<div class="row history"><h1>Saved examples</h1><button class="outline" id="download" ' +
    (!records.length ? "disabled" : "") +
    ">" +
    icon(Download) +
    ' Export JSON</button></div><p id="notice">' +
    (justSaved
      ? store.sample
        ? "Example saved. "
        : "Example saved and verified in Jira. "
      : "") +
    esc(historyIssue) +
    " " +
    (store.sample
      ? "Sample data · Stored in this browser only."
      : "Confirmed examples on " + esc(store.story.key)) +
    "</p>" +
    (records.length
      ? records
          .map(({ scenario, expected, choice: i, savedAt, story }, index) => {
            const c = scenario.cart;
            return (
              '<article class="panel record"><div class="row"><b>' +
              esc(story.key) +
              " · Confirmed " +
              letter(i) +
              "</b><small>" +
              new Date(savedAt).toLocaleString() +
              "</small></div><h3>" +
              esc(story.summary) +
              "</h3><p>Given a " +
              money(c.subtotal) +
              " cart, " +
              money(c.coupon) +
              " coupon and " +
              money(c.shipping) +
              " shipping fee · " +
              (c.member ? "Member" : "Guest") +
              "</p><p>When checking " +
              ruleText(scenario.rules[i], scenario.threshold) +
              "</p><strong>Then " +
              (expected.eligible ? "eligible" : "ineligible") +
              " · Shipping " +
              money(expected.shipping) +
              " · Total " +
              money(expected.total) +
              '</strong><button class="edit" id="replay' +
              index +
              '">Replay in workspace ' +
              icon(ArrowRight) +
              "</button></article>"
            );
          })
          .join("")
      : historyIssue
        ? ""
        : '<p class="panel empty">Choose a reading in the workspace to save your first example.</p>');
  records.forEach(
    (r, i) =>
      ($("replay" + i).onclick = () => {
        s = structuredClone(r.scenario);
        manual = true;
        origin = "Saved cart";
        choice = null;
        workspace();
      }),
  );
  $("download").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "forkspec-" + store.story.key + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
async function openStore(useSample) {
  $("app").textContent = "Opening story…";
  document
    .querySelectorAll("header button")
    .forEach((el) => (el.disabled = true));
  try {
    store = useSample
      ? localStore
      : await jiraStore(await import("@forge/bridge"));
    document.body.classList.toggle("jira", !useSample);
    $("workspace").textContent = useSample ? "Workspace" : "Compare";
    $("saved").firstChild.textContent = useSample
      ? "Saved examples "
      : "Saved ";
    historyIssue = "";
    records = await store.list().catch((error) => {
      if (useSample) throw error;
      historyIssue =
        "Saved decisions unavailable. Check Jira access before saving.";
      return [];
    });
    links = { status: "loading", examples: [] };
    const active = store;
    Promise.resolve(active.links()).then((result) => {
      if (store !== active) return;
      links = result;
      if ($("find") && $("choose0")) linkedPanel();
    });
    $("count").textContent = historyIssue ? "?" : records.length;
    $("badge").innerHTML = useSample
      ? icon(FlaskConical, 15) + " Sample mode"
      : "Jira";
    $("reset").hidden = !useSample;
    $("reset").innerHTML = icon(RotateCcw, 16);
    $("reset").onclick = () =>
      dialog(
        "Reset sample?",
        "<p>Restore the original cart and remove all local sample examples. Jira issues are unaffected.</p>",
        "Reset sample",
        () => openReset(),
      );
    $("switch").hidden = !inForge;
    $("switch").textContent = useSample ? "Open Jira issue" : "Try sample";
    $("switch").onclick = () => openStore(!useSample);
    s = sample();
    manual = false;
    origin = "Test cart";
    choice = null;
    const threshold = parseThreshold(store.story.summary);
    if (threshold !== null) s.threshold = threshold;
    else if (!useSample) s.threshold = NaN;
    $("workspace").onclick = workspace;
    $("saved").onclick = () => historyView();
    document
      .querySelectorAll("header button")
      .forEach((el) => (el.disabled = false));
    const detected = !useSample && detectPolicy(store.story.summary);
    if (detected) showPolicy(detected.kind, detected.limit);
    else workspace();
  } catch (e) {
    $("app").innerHTML =
      '<p role="alert">' +
      esc(e.message) +
      '</p><button id="retry">Retry</button> <button id="sample">Open sample</button>';
    $("retry").onclick = () => openStore(useSample);
    $("sample").onclick = () => openStore(true);
  }
}
function openReset() {
  localStore.reset();
  openStore(true);
}
openStore(!inForge);
