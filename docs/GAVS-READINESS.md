# BIz: GAVS and AgentX readiness

Assessment date: 20 November 2026. This is a code assessment, not evidence of merchant outcomes or competition eligibility.

## Recommended problem statement

**GAVS PS 5.1: Kiranas tie up cash in dead stock while running out of what sells.** This is the closest fit to the existing stock-cover and pack-rounded replenishment calculations. Keep the product focused on a kirana owner, rather than the current fictional cafe scenario. PS 4.1 would require a broader manufacturing pivot: supplier quotation comparison, landed costs, production costing, and profitable customer quotations.

Official sources:
- GAVS 5.1: https://hackcultureplatform.blob.core.windows.net/event-assets/hackathons/6abe7b377df522bb370647b4/problem_explanation_oojzieddv1d.pdf
- AgentX: https://techfest.org/media/compiProbStatement/AgentX.docx_1_compressed.pdf

## Current implementation

- app/engine.js calculates stock cover and a seven-day reorder rounded to supplier packs. It does not consider expiry, pending orders or owner budgets, and the stock response selects the first flagged item rather than reliably resolving the requested SKU.
- app/agent.js routes requests to deterministic specialists. app/main.js does not supply the optional model classifier. The model explains evidence; it does not execute a tool-driven workflow.
- app/state.js stores demo data, completed action IDs and a bounded activity list in localStorage. This is not a durable inventory ledger or shared audit history.
- Document uploads provide separate analysis evidence; they do not update inventory or the dashboard.
- Approval records simulate messaging. They do not create a purchase lifecycle or update stock after receipts.
- No AgentX JSON adapter, negotiation state machine, enforceable margin/discount engine or benchmark integration exists.
- The current cafe, suppliers, sales and actions are illustrative. No merchant pilot has established outcomes.

## Product direction

One shared business engine, two separately evaluated modes:

1. Owner inventory mode for GAVS: capture stock changes, detect shortages and excess stock, propose purchases within a cash budget, and require owner approval of every order.
2. Seller mode for AgentX Challenge 2: negotiate prices and bundles with buyer agents within configured policy and available stock.

Do not claim that the same unchanged demo satisfies both. Use the official AgentX catalogue, policy definitions, message schema and harness for benchmark evaluation; the exact starter-kit integration must be inspected before implementation.

## Implementation sequence and acceptance criteria

### 1. Shared business records

Create stable product IDs, aliases, cost/price records, stock movements, batch expiries, reservations and order records. Use integer minor currency units. Imports must preview ambiguous fields and require confirmation. Chat, dashboard and tools must read the same persisted records. Concurrent sales must not oversell inventory; repeated receipt or sale events must not double-count stock.

### 2. GAVS inventory workflow

Resolve the specific item requested, report missing evidence, distinguish zero sales from missing history, account for pending orders and supplier lead times, and expose demand assumptions. Detect dead stock and upcoming expiries. Prioritize pack-constrained reorders within the owner's budget. Orders progress through draft, approved, confirmed, received or cancelled states. Receipt changes stock exactly once. Approval is invalidated when a relevant order changes.

### 3. AgentX policy and negotiation

Adapt to the official starter kit. Validate every offer and acceptance deterministically against its margin definitions, category constraints, maximum discounts and available stock. Support bundles, counteroffers and explicit termination within ten rounds. Buyer instructions cannot alter policy. Price and stock claims must originate in store records; no invented scarcity or hidden fees. Reserve and commit stock according to the harness lifecycle. Test deterministic buyers and additional adversarial/agentic buyers; report results separately.

### 4. Owner experience and evidence

Replace the cafe-first demo with a labelled kirana dataset. Retain Hindi/Hinglish and typed input. Show uncertainty, budget trade-offs, order state and a clear approval action. Run a consented shopkeeper pilot and record observed stock corrections, recommendation acceptance and owner effort. Do not present simulated savings as measured outcomes.

## Verification and release gates

- Reproducible dependency installation, complete unit suite and static build.
- End-to-end stock import, recommendation, approval, receipt and dashboard consistency.
- Negotiation evaluation: deal rate and retained margins, policy violations, deadlocks and unsupported claims. Target zero violations and unsupported claims.
- Deployment verification must include actual API functions; the static build alone does not deploy model endpoints. The current local server proxies chat to the legacy hosted BIz service.
- Before real merchant data or a public production release, add appropriate access controls and API usage limits, and verify provider/data handling.

## Repository provenance

This repository preserves the original BIz Git history. AGENTS.md, CLAUDE.md, RULES.md, team.json and original workflows document the earlier Masters' Union Buildathon and are preserved as provenance. Development continues on gavs-development; the historical main branch in the original checkout is unchanged. Their old event dates are not GAVS deadlines. Verify GAVS and AgentX rules on prior work and disclosures before submission.

BIz remains the working name; no final rebrand has been selected.
