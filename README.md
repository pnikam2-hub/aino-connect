# aino-connect — Connected Factory Readiness checker (minimal v0)

Customer-facing Tier 01 readiness tool for **AI Native Organisations** (Industry 4.0 for
Indian MSMEs). A plant owner lists their machines and gets an honest, per-asset
connectivity verdict, a Tier 01 readiness rating, a field-readiness summary for the
implementation partners (Shaurrya / DEWiN / OJI), and a placement on the 3-stage
AI Native factory ladder, ending in a CTA to book the 60-minute readiness review.

This is the **minimal v0** chosen in the `/plan-ceo-review` (validate the core value with
the least code). The PRD (`../PRD-connected-factory-readiness.md`) is the north-star
architecture; this v0 is the smallest honest slice toward it.

## Run it locally

No build step, no backend, no API key. Python 3 only (to serve the static files):

```bash
cd aino-connect
python3 -m http.server 8080
# open http://localhost:8080
```

(Or just open `index.html` directly in a browser.)

## What's in v0

- `index.html` / `styles.css` — a single-page tool matching the industry site's visual
  language (Inter, near-black `#09090b`, the 3-stage ladder, the partner line, the four
  working principles).
- `app.js` — the deterministic assessment engine (see below).

## The moat: deterministic honesty

Every verdict comes from a **deterministic protocol-mapping table** in `app.js`
(`PROTOCOL_MAP`). The engine never invents a feasibility verdict. Any interface it cannot
classify is reported as **"Needs manual survey"** — never an optimistic guess. This is the
single thing that separates this tool from a salesy readiness quiz, and it is non-negotiable.

Verdicts: `Connectable (native)` · `Connectable via gateway` · `Retrofit required` ·
`Needs manual survey`.

Tier 01 rating (per the PRD rubric):
- **Ready** — telemetry path for ≥80% of critical assets and ≥60% of all assets connectable.
- **Partial** — a mix, or 40–80% connectable, or a critical asset lacks a path.
- **Not ready** — <40% connectable.

A line prefixed with `*` marks a critical (bottleneck) asset. If none are marked, the whole
set is treated as critical (conservative).

## Agency layer (v0.1 plug-in — not built in v0)

`parseIntakeToAssets(rawText)` in `app.js` currently does simple line-based parsing. To make
the tool genuinely agentic, replace its body with a call to the assessment agent
(**GLM-5.2** via the gstack / Claude Code backend) to handle free-text and Hinglish intake
and adaptive clarification. The deterministic table stays the authority the agent must defer
to — it must never override a `survey` verdict with an optimistic one.

## Validation gate (before any further build)

Run this v0 with **3 real MSME factories**. Pass = ≥2 of 3 book the review or request a
follow-up within 2 weeks. Fail = revise before building the WhatsApp-first agent or the full
deterministic architecture. See the design doc and CEO plan for the full rationale.

## Deferred (after v0 earns the booking)

- WhatsApp-first agent + thin web landing (the high-leverage channel for this audience).
- Full architecture: validation harness, automated partner routing, analytics, monthly
  re-validation against the 10-factory ground-truth set.
- Board-shareable PDF, ROI calculator, Stage-02 readiness tool.

## Book CTA

`#book-cta` currently points at `https://industry.ainativeorganisations.com/`. Point it at
the real booking endpoint / calendar link before launch (marked `TODO(v0.1)` in `index.html`).
