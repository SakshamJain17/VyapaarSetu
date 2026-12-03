# VyapaarSetu — AgentX seller architecture

Buyer JSON → bounded model/tool loop → deterministic policy validation → grounded response → reservation or settlement → transcript.

## Core

agentx/seller.py implements the official Python Seller interface. It loads no private buyer reservation data. The caller supplies store and policy dictionaries. Agentic mode chooses tool actions through Ollama, Inception or Vercel AI Gateway. Each turn permits at most four model calls within a 24-second model budget. The seller records tool observations and recovers to a valid deterministic strategy after invalid output, timeouts or provider failures.

## Pricing and truthfulness

The minimum unit price is the maximum of cost / (1 − category margin) and list price × (1 − maximum discount), rounded to a whole rupee at least as high as the official harness floor. Offers never exceed list or stock. Acceptance validates the buyer’s entire priced basket without duplicate lines. Public text is generated from validated monetary and quantity data. Counterparty prose cannot change store policy.

## State and tools

The local Node service serializes operations and stores sessions, transcript, model state and remaining stock in .data/negotiations.json. Active quoted lines reserve shared stock. Settlement deducts once. Revision checks and durable request IDs prevent stale or duplicate mutations. The browser can step turns or run agents to completion, inspect tool results, export transcripts and resume sessions.

The Vercel Python function uses the same Python seller and official catalogue. The current deployment uses an authenticated local Ollama bridge over a temporary HTTPS tunnel. It depends on the local machine and tunnel remaining online. Gateway mode also supports a per-request OIDC credential, but account billing currently blocks that provider. Signed session tokens prevent client modification. Hosted sessions are isolated sandbox cases, with browser persistence and no shared merchant inventory. They are a demonstration environment rather than a production order ledger.

## Evaluation and resilience

The official starter harness and evaluator remain unchanged under agentx/official with their attribution. Public deterministic, public LLM and independent LLM buyer runs have separately labelled reports. Tests cover malformed and manipulative messages, price constraints, offer truthfulness, duplicate requests, stock reservations, settlement, model failure, end-of-round behavior and deterministic identity fairness. Hidden buyer results are unavailable until the organizer evaluates the submission.

## Rezolve Labs capability

TraceWare commerce claim verification has a fail-closed adapter that sends actual quote observations. Live usage still requires the team’s Labs API key and merchant ID. Live usage is not claimed. The revised PDF and linked starter kit supplied on 28 November 2026 remove the earlier mandatory Rezolve requirement; this adapter is optional.

## Costs

Model token counts and turn latency are recorded. Ollama uses local resources. Cloud spending depends on the selected provider’s current rates and observed token counts. No unsupported fixed rupee cost is asserted.

## December hardening

The bundle planner observes only well-formed numeric bids matching the active basket. It never reads hidden buyer scenarios or treats a stated budget as truth. Integral budget allocation respects every line's policy floor, quantity and previous quoted ceiling. Resizing a basket resets aggregate observations. Model concession choices are constrained to a narrow tactical range around the planner's recommendation; every response still passes the monetary validator.

Every turn now exports a policy certificate with catalogue/policy hashes and explicit line constraints. Decision records form a hash-linked chain. `python3 agentx/verify_export.py session.json --expected-head HASH` checks chain integrity and policy compliance. A separately trusted head is needed to detect complete replacement; the hash chain is not an organizer attestation or digital signature. The hosted session HMAC is a separate integrity mechanism. Hosted stateless sessions remain forkable demonstration cases, not a globally durable order ledger.

The arena now performs a bounded model reachability check and labels actual turn sources. Reachability does not guarantee the model will produce a valid decision. Malformed model output and timeouts still lead to labelled fallback. The authenticated local bridge and temporary tunnel remain availability dependencies; this is not independent always-on hosting.

Commercial model prompts include structured buyer type/items, not buyer prose. Numeric observations are taint-checked for known active SKUs, exact quantities and finite prices; rejected injected lines do not update the planner. Prose can trigger an audit flag but cannot alter monetary authority.
