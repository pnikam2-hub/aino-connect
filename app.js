/* ============================================================================
 * Connected Factory Readiness — minimal v0 assessment engine
 *
 * HONESTY MODEL (the moat): the verdict for every asset is produced by a
 * DETERMINISTIC protocol-mapping table below. The engine never invents a
 * feasibility verdict. Any interface it cannot classify is reported as
 * "Needs manual survey" — never an optimistic guess. This is deliberate and
 * non-negotiable; it is what separates this tool from a salesy readiness quiz.
 *
 * AGENCY LAYER (v0.1 plug-in): `parseIntakeToAssets(rawText)` currently does
 * simple line-based parsing. Replace its body with a call to the assessment
 * agent (GLM-5.2 via the gstack/Claude Code backend) to handle free-text and
 * Hinglish intake and adaptive clarification. The deterministic table below
 * stays the authority the agent must defer to.
 * ========================================================================== */

// Deterministic protocol-mapping table. Order matters: first match wins.
// verdict ∈ { native, gateway, retrofit, survey }
const PROTOCOL_MAP = [
  // Cloud-ready native interfaces — stream directly.
  { keys: ["opc-ua", "opc ua", "opcua", "mqtt"], verdict: "native",
    method: "Native digital interface — stream telemetry via OPC-UA/MQTT directly." },

  // Standard industrial networks — gateway required.
  { keys: ["profinet", "ethercat", "ethernet/ip", "ethernet-ip", "ethernetip",
          "ethernet ip", "devicenet", "controlnet", "ethernet"], verdict: "gateway",
    method: "Standard industrial network — connect via an OPC-UA/MQTT gateway." },

  // Modbus controllers — gateway required.
  { keys: ["modbus"], verdict: "gateway",
    method: "Modbus controller — connect via a protocol gateway." },

  // No usable digital interface — retrofit needed.
  { keys: ["analog", "4-20ma", "4 20 ma", "4-20 ma", "0-10v", "0-10 v",
          "relay", "no interface", "manual", "mechanical", "pneumatic"], verdict: "retrofit",
    method: "No digital interface — retrofit a sensor or I/O module to capture state." },
];

const SURVEY = { verdict: "survey",
  method: "Unrecognized or unspecified interface — flag for an on-site survey before any commitment." };

const VERDICT_LABEL = {
  native:   "Connectable (native)",
  gateway:  "Connectable via gateway",
  retrofit: "Retrofit required",
  survey:   "Needs manual survey",
};

// Anything that has a realisable telemetry path (native or via gateway).
const HAS_PATH = (v) => v === "native" || v === "gateway";

/* ----------------------------------------------------------------------------
 * Intake parsing (v0). One asset per line. Leading "*" marks a critical asset.
 * Expected: "<type>, <interface/protocol>, <year>"
 * ------------------------------------------------------------------------- */
function parseIntakeToAssets(rawText) {
  // v0.1: replace with LLM (GLM-5.2) intake + adaptive clarification.
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line) => {
    const critical = line.startsWith("*");
    const clean = critical ? line.slice(1).trim() : line;
    const parts = clean.split(",").map((p) => p.trim()).filter(Boolean);
    const type = parts[0] || "Unnamed machine";
    const iface = parts.slice(1).join(", ");            // everything after the type
    const entry = classifyInterface(iface + " " + type); // type often names the protocol
    const year = (clean.match(/\b(19|20)\d{2}\b/) || [])[0];
    return { raw: line, type, iface, year, critical, ...entry };
  });
}

function classifyInterface(text) {
  const lower = (text || "").toLowerCase();
  for (const entry of PROTOCOL_MAP) {
    for (const k of entry.keys) {
      if (lower.includes(k)) return entry;
    }
  }
  return { ...SURVEY };
}

/* ----------------------------------------------------------------------------
 * Tier 01 rating (per the PRD rubric). Honest by construction.
 *   Ready    : telemetry path for ≥80% of critical assets AND ≥60% of all assets connectable
 *   Partial  : critical assets a mix, OR 40–80% of all assets connectable
 *   Not Ready: <40% connectable, or a critical asset has no path
 * If no asset is marked critical, the whole set is treated as critical (conservative).
 * ------------------------------------------------------------------------- */
function rate(assets) {
  const critical = assets.filter((a) => a.critical);
  const critSet = critical.length ? critical : assets;
  const critWithPath = critSet.filter((a) => HAS_PATH(a.verdict)).length;
  const critPct = critWithPath / critSet.length;
  const connectable = assets.filter((a) => HAS_PATH(a.verdict)).length;
  const overallPct = connectable / assets.length;
  const anyCritWithoutPath = critSet.some((a) => !HAS_PATH(a.verdict));

  if (critPct >= 0.8 && overallPct >= 0.6) {
    return { value: "ready", label: "Ready",
      reason: `Telemetry path exists for ${pct(critPct)} of your critical assets and ${pct(overallPct)} of all assets. Strong foundation to move to Stage 02.` };
  }
  if (!anyCritWithoutPath && overallPct >= 0.4) {
    return { value: "partial", label: "Partial",
      reason: `${pct(overallPct)} of assets are connectable, but several need gateways or retrofits before telemetry is reliable.` };
  }
  if (overallPct >= 0.4) {
    return { value: "partial", label: "Partial",
      reason: `At least one critical asset has no telemetry path yet (${pct(overallPct)} of all assets connectable). Close the critical gaps first.` };
  }
  return { value: "notready", label: "Not ready",
    reason: `Only ${pct(overallPct)} of assets are connectable. Stage 01 connectivity work is required before AI-readiness makes sense.` };
}

const pct = (x) => Math.round(x * 100) + "%";

// If everything came back "survey", we could not honestly classify the plant.
function isUnparseable(assets) {
  return assets.length > 0 && assets.every((a) => a.verdict === "survey");
}

/* ----------------------------------------------------------------------------
 * Partner field-readiness summary (the implementation handoff).
 * ------------------------------------------------------------------------- */
function partnerReadiness(assets) {
  const gateways = assets.filter((a) => a.verdict === "gateway").length;
  const retrofits = assets.filter((a) => a.verdict === "retrofit").length;
  const surveys = assets.filter((a) => a.verdict === "survey").length;
  const native = assets.filter((a) => a.verdict === "native").length;

  const items = [];
  if (native) items.push({ who: "DEWiN", text: `${native} asset(s) stream natively — cloud/platform ingest and visibility can begin.` });
  if (gateways) items.push({ who: "Shaurrya", text: `${gateways} asset(s) need connectivity gateways (Profinet/Ethernet/Modbus → OPC-UA/MQTT).` });
  if (retrofits) items.push({ who: "OJI", text: `${retrofits} asset(s) need retrofit sensors or edge I/O to capture state.` });
  if (surveys) items.push({ who: "Joint survey", text: `${surveys} asset(s) have unrecognized interfaces and need an on-site survey.` });
  if (!items.length) items.push({ who: "—", text: "No actionable assets parsed." });
  return items;
}

/* ----------------------------------------------------------------------------
 * Rendering
 * ------------------------------------------------------------------------- */
const $ = (id) => document.getElementById(id);

function render(assets) {
  const rating = rate(assets);

  // Rating card
  const rc = $("rating-card");
  const valueClass = rating.value === "ready" ? "ready"
                   : rating.value === "partial" ? "partial"
                   : rating.value === "notready" ? "notready" : "survey";
  rc.innerHTML = `
    <p class="rating-label">Tier 01 · Connected Factory Readiness</p>
    <p class="rating-value ${valueClass}">${rating.label}</p>
    <p class="rating-reason">${rating.reason}</p>`;

  // Asset table
  const tbody = $("asset-table").querySelector("tbody");
  tbody.innerHTML = assets.map((a) => `
    <tr>
      <td>${escapeHtml(a.type)}${a.critical ? '<span class="crit">critical</span>' : ""}</td>
      <td>${escapeHtml(a.iface || "—")}</td>
      <td><span class="v ${a.verdict}">${VERDICT_LABEL[a.verdict]}</span></td>
      <td>${escapeHtml(a.method)}</td>
    </tr>`).join("");

  // Partner readiness
  $("partner-readiness").innerHTML = partnerReadiness(assets)
    .map((p) => `<li><strong>${p.who}</strong> — ${escapeHtml(p.text)}</li>`).join("");

  $("report").hidden = false;
  $("report").scrollIntoView({ behavior: "smooth", block: "start" });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ----------------------------------------------------------------------------
 * Wire up
 * ------------------------------------------------------------------------- */
$("assess").addEventListener("click", () => {
  const raw = $("machines").value;
  const err = $("form-error");
  err.hidden = true;

  if (!raw.trim()) {
    err.textContent = "Enter at least one machine before assessing. One per line.";
    err.hidden = false;
    return;
  }

  const assets = parseIntakeToAssets(raw);
  if (!assets.length) {
    err.textContent = "We could not read any machines from that. Try one per line: type, interface, year.";
    err.hidden = false;
    return;
  }

  // Honest fallback: if nothing is recognizable, say so plainly — never fabricate.
  if (isUnparseable(assets)) {
    const rc = $("rating-card");
    rc.innerHTML = `
      <p class="rating-label">Tier 01 · Connected Factory Readiness</p>
      <p class="rating-value survey">Needs manual survey</p>
      <p class="rating-reason">We could not classify any of the interfaces you described from text alone. That is an honest “we don’t know yet,” not a low score. An on-site survey will map them properly.</p>`;
    $("asset-table").querySelector("tbody").innerHTML = assets.map((a) => `
      <tr><td>${escapeHtml(a.type)}</td><td>${escapeHtml(a.iface || "—")}</td>
      <td><span class="v survey">${VERDICT_LABEL.survey}</span></td><td>${escapeHtml(a.method)}</td></tr>`).join("");
    $("partner-readiness").innerHTML = `<li><strong>Joint survey</strong> — all ${assets.length} asset(s) need an on-site interface survey.</li>`;
    $("report").hidden = false;
    $("report").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  render(assets);
});

$("sample").addEventListener("click", () => {
  $("machines").value =
    "*CNC mill, Profinet, 2018\n" +
    "Injection moulder, Modbus, 2012\n" +
    "*Compressor, analog 4-20mA, 2009\n" +
    "Paint booth, no interface, 2015\n" +
    "Packing line, OPC-UA, 2022";
});
