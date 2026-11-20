# GAVS readiness — VyapaarSetu

Updated 20 November 2026. This supersedes the initial BIz-only assessment.

## Selected PS: 5.1

The current project directly addresses kirana stock shortages, excess/expiring stock and budget-limited replenishment. Official brief: https://hackcultureplatform.blob.core.windows.net/event-assets/hackathons/6abe7b377df522bb370647b4/problem_explanation_oojzieddv1d.pdf

## Implemented

- Independent new VyapaarSetu landing page and workspace; complete BIz source retained.
- Local persistent catalogue and expiry batches, FEFO sales, owner demand estimates and stock imports with review.
- Autonomous deterministic scans every 60 seconds while the server runs, plus replanning after changes.
- Pack-rounded supplier drafts that account for approved orders and remain inside a purchase envelope.
- Explicit approve/reject/receive lifecycle, budget reservation/release, expiry disposal and event history.
- Atomic JSON file replacement, serialized single-process writes, request idempotency and optimistic revision checks.
- Product-specific English, Hindi and Hinglish stock answers from the shared ledger.
- Optional retained BIz document explanation feature; no dependency on the old hosted BIz API.

## Before a final submission

- Verify event rules regarding existing code and disclose the original BIz history.
- Validate the workflow with a kirana owner and replace illustrative demand/cost assumptions.
- Measure first-week usefulness; do not infer actual savings from seeded data.
- Add a model-driven tool workflow if required for the final agentic-AI category; current autonomy is deterministic monitoring and drafting.
- Implement partial and per-batch receipts, supplier cost confirmations and better demand-history capture.
- Decide the hosting/data architecture before public multi-user access. Current storage is for one local server process.
- GitHub upload requires the authenticated account to authorize workflow-file uploads. A successful local build does not mean a successful remote push or deployment.

## AgentX

Challenge 2 remains the relevant extension: a seller negotiating price and bundles against buyer bots. It still needs the official store/policy loader, harness adapter, guarded negotiation loop, truthful claims and benchmark results. Do not submit the GAVS inventory monitor unchanged as an AgentX seller.
