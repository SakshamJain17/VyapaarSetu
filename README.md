# VyapaarSetu

**The right stock. Every rupee considered. The final call is yours.**

VyapaarSetu is a commerce project targeting AgentX Challenge 2 built on the full BIz codebase. Its focus is **Selling to Machines: profitable and honest negotiation with buyer agents**. The original code and Git history are preserved; the new entry point is a scroll-led introduction and a connected kirana workspace.

## Run

Requires **Node.js 22+**:

```sh
npm ci --ignore-scripts
npm run dev
```

Open http://localhost:4173 for the introduction, or http://localhost:4173/workspace.html for the working product. The server binds to loopback. No API key is needed for the stock workspace.

```sh
npm test
npm run build
```

The build exports static frontend assets only. **The workspace requires the Node server and durable local storage. Uploading dist/ to a static host does not deploy its API or monitor.** Do not run multiple server processes against the same data file.

## Working flow

1. The server initializes a clearly labelled illustrative kirana inventory and scans immediately.
2. A deterministic monitor checks stock every 60 seconds while the server is running. Sales, receipts, imports and budget changes also trigger replanning.
3. It flags low stock, expiry and slow stock; expired batches are excluded from sellable quantities.
4. It prepares supplier purchase drafts within the owner's remaining purchase envelope. Quantities respect pack sizes, expected daily demand, lead time and approved purchases on order.
5. The owner reviews a draft and approves or rejects it. Approval reserves budget; it does not send a supplier order or payment.
6. The owner records a full receipt and expiry date. Stock updates once, and the purchase history remains visible.
7. Sales consume the earliest sellable expiry first. The local English/Hindi/Hinglish calculation assistant answers product, expiry and budget questions from these same records.

This is **bounded autonomous monitoring and drafting**, implemented in deterministic software. It is not a language-model planner, a learned forecast, or autonomous purchasing. Final purchasing authority stays with the owner, as AgentX Challenge 2 requires.

## Import your inventory

Use [the example CSV](docs/sample-inventory.csv). The workspace previews and validates imports, then requires confirmation before replacing inventory. Receive or cancel approved orders first.

Required columns:

```text
id,name,supplier,cost,stock,daily_demand,pack,lead_days,expiry
```

Optional: aliases (pipe-separated) and category. Cost is rupees with up to two decimal places. Quantities, demand, packs and lead times are whole numbers; a unit is a retail pack, not a fraction of a kilogram. Expiry uses YYYY-MM-DD. Imports support 1–500 products under 2 MB, one opening batch per product. Costs and daily demand are owner-supplied inputs, not independently verified facts.

## Persistence and boundaries

Records are stored in .data/inventory.json, ignored by Git. Override its location with VYAPAAR_DATA_FILE; set PORT to change the local port. Writes are serialized within one server process and replace the file atomically. Revision checks prevent stale approvals. Request IDs prevent duplicate retries across restarts. The latest 500 activity events are shown/retained; order history and request IDs remain in the store.

Use Export backup for a complete JSON backup. To restore, stop the server, preserve the existing data file, replace it with the exported JSON and restart. Backups contain business records; keep them private. Do not edit the store while the server is running.

The purchase budget is an owner-defined cumulative envelope: approved and received purchases both count against it; cancelling an approved order releases its amount. Increase the envelope explicitly when adding purchasing funds. Drafts reserve no budget. The prototype does not track bank balances, tax, supplier price changes, actual payments or partial deliveries. A receipt uses one expiry date across its lines; use the earliest verified label date. Batch-specific partial receipts are future work.

## Original BIz tools

The full original chat, document analyser, cafe dashboard, calculation tests and experimental messaging adapters remain in the repository. Open /legacy.html for the original chat and /dashboard.html for its separate cafe demonstration. They do **not** use the new kirana ledger. See [the original README](docs/BIz-ORIGINAL.md) and [architecture reference](docs/AGENT-REFERENCE.md).

The new server no longer forwards chat to the old hosted BIz deployment. The optional legacy document explainer calls Inception only when INCEPTION_API_KEY is set in the process environment. Its questions and extracted document text are sent to that provider. The stock workspace never needs that key. Existing Meta/Twilio adapters remain experimental and disconnected from the new ledger.

## Design

The landing page follows the supplied Swiss poster brief: warm paper, ink, red, Anton/Archivo/JetBrains Mono, four sticky scroll scenes, left-to-right text wipe, coherent five-stage timeline and a deterministic canvas route. A single rAF loop updates progress; IntersectionObserver reveals individual text elements. Reduced-motion CSS removes long pins and reveals content immediately. Fonts are requested from Google Fonts; system fallbacks remain usable.

## Verification and remaining work

The automated suite covers the inherited BIz tools plus budget constraints, receipt authority, FEFO sales, expiry exclusion, cancellation, CSV validation, persistent idempotency, stale requests and the HTTP approval-to-receipt flow. Browser verification also exercised approval, receipt and Hindi product lookup.

This is a working local prototype, not a claim of production readiness or measured merchant savings. Next steps are a real kirana pilot, better demand history, partial/batch-specific receipts, secure multi-user hosting and an actual model-driven workflow if required for the final agentic-AI entry. AgentX seller negotiation and its official benchmark adapter are not implemented in the current build.

The original AGENTS.md, CLAUDE.md, RULES.md, team.json and event workflows document the earlier Buildathon. They remain intact for provenance; old event dates and metadata are historical event metadata. Work continues on agentx-development. See docs/AGENTX-REQUIREMENTS.md for the current competition requirements and implementation gaps.
