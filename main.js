import { clashes } from "./linked.js";
import "@fontsource-variable/inter";
import "./style.css";
import {
  createElement,
  RotateCcw,
  ShoppingCart,
  GitFork,
  Link2,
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
    <div class="row"><div class="key">${icon(Bookmark, 14)}${esc(store.story.key)} · Shipping check</div>
    <button id="ask" class="primary">${icon(MessagesSquare, 16)} Ask Rovo</button></div>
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
function workspace() {
  tab("workspace");
  $("app").innerHTML =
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
    '<div id="cards"></div><section id="decision" class="panel"></section><section class="panel" id="links"></section></section></div>';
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
      <button class="edit" id="edit${i}" aria-label="Edit reading ${letter(i)}" title="Edit reading ${letter(i)}">${icon(SlidersHorizontal, 15)}</button></div>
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
function linkedPanel() {
  const panel = $("links");
  if (!panel) return;
  const notes = {
    sample: "Synthetic link · local demo",
    loading: "Checking Teamwork Graph…",
    unavailable:
      "Teamwork Graph and Jira links unavailable. No linked decisions checked.",
    partial: "Partial results · some links or decisions could not be checked.",
    ok:
      links.source === "jira"
        ? "Jira issue links · Graph unavailable or empty"
        : "Teamwork Graph · visible Jira decisions",
  };
  const conflicts = clashes(s, links.examples);
  const wasOpen = panel.querySelector("details")?.open;
  const matches = links.examples.filter((e) => e.threshold === s.threshold);
  const first = conflicts[0];
  const headline = first
    ? esc(first.issueKey) +
      " · " +
      money(first.expected.total) +
      " confirmed · conflicts with " +
      first.against.map(letter).join(" & ")
    : links.status === "loading"
      ? "Checking linked decisions…"
      : links.status === "unavailable"
        ? "Linked decisions unavailable"
        : !links.examples.length
          ? "No visible linked examples"
          : !matches.length
            ? "No linked example at this threshold"
            : "No conflict in " + matches.length + " checked example(s)";
  panel.innerHTML =
    "<details><summary>" +
    icon(Link2, 16) +
    "<span>" +
    (links.source === "jira"
      ? "Jira links · "
      : links.source === "graph"
        ? "Teamwork Graph · "
        : "") +
    headline +
    (links.status === "partial" ? " · Partial" : "") +
    (links.status === "sample" ? " · Sample" : "") +
    "</span>" +
    icon(ChevronDown, 16) +
    '</summary><div class="row"><strong>Linked decisions</strong><small>' +
    notes[links.status] +
    "</small></div>" +
    (conflicts.length
      ? conflicts
          .map((e, i) => {
            const c = e.cart;
            return (
              '<div class="clash"><p><b>' +
              esc(e.issueKey) +
              "</b> confirmed " +
              money(e.expected.total) +
              " (" +
              (e.expected.eligible ? "eligible" : "ineligible") +
              ") for a " +
              money(c.subtotal) +
              " cart with " +
              money(c.coupon) +
              " off, " +
              money(c.shipping) +
              " shipping · " +
              (c.member ? "Member" : "Guest") +
              ".</p><p>On that cart, " +
              e.against
                .map(
                  (j) =>
                    "reading " +
                    letter(j) +
                    " gives " +
                    money(e.results[j].total) +
                    " (" +
                    (e.results[j].eligible ? "eligible" : "ineligible") +
                    ")",
                )
                .join(" and ") +
              '.</p><button class="edit" id="use' +
              i +
              '">Try linked cart ' +
              icon(ArrowRight) +
              "</button></div>"
            );
          })
          .join("")
      : matches.length
        ? matches
            .map(
              (e) =>
                "<p>" +
                esc(e.issueKey) +
                " · " +
                money(e.expected.total) +
                " confirmed · " +
                ruleText(e.confirmedRule, e.threshold) +
                "</p>",
            )
            .join("")
        : ["sample", "ok", "partial"].includes(links.status)
          ? "<p>No conflicting example found at this threshold among the decisions checked.</p>"
          : "") +
    "</details>";
  panel.querySelector("details").open = Boolean(wasOpen);
  conflicts.forEach(
    (e, i) =>
      ($("use" + i).onclick = () => {
        s.cart = { ...e.cart };
        origin = e.issueKey + " cart";
        choice = null;
        workspace();
      }),
  );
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
  linkedPanel();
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
    "</strong><p>" +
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
        const warning = clashes(s, links.examples).filter((e) =>
          e.against.includes(choice),
        );
        dialog(
          "Save to " + esc(store.story.key) + "?",
          "<p>" +
            esc(ruleText(s.rules[choice], s.threshold)) +
            " · Total " +
            money(results[choice].total) +
            "</p><p>This adds a regression example visible to people with issue access.</p>" +
            (links.status !== "ok"
              ? "<p>Linked decision check is " +
                esc(links.status) +
                ". Some conflicts may be missing.</p>"
              : "") +
            (warning.length
              ? "<p>Conflicts with linked examples from " +
                warning.map((e) => esc(e.issueKey)).join(", ") +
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
    workspace();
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
