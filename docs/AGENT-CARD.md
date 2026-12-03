# VyapaarSetu Seller Agent

AgentX Challenge 2, Selling to Machines. Official Python Seller interface with start(negotiation_id) and respond(message).

## Negotiation authority

Quote available products as multi-line bundles. Consider price counteroffers, reduce a requested basket, accept a fully valid priced bid, or walk away. The seller ends unresolved negotiations by its tenth seller turn. All prices are final in rupees.

## Enforced constraints

Every priced line must satisfy category margin, maximum discount, list-price ceiling and stock. Duplicate SKUs, boolean quantities/prices, nonfinite amounts, incomplete accepted baskets and injected extra products are rejected. The implementation matches the official harness floor, including its floating-point rounding behavior, while also checking the exact decimal floor.

## Agentic behavior

An LLM selects bounded JSON tool actions. Tools retrieve catalogue evidence, inspect policy, review bids, propose guarded concessions and select acceptance or walk-away. Monetary calculation and settlement occur outside the model. Public text is rendered from validated results. A provider failure returns an explicitly labelled deterministic strategy. The UI exposes the observed tools, source, latency and token usage in exported session state.

## Fairness

Buyer identity never enters the pricing prompt. Identical deterministic baskets and bid histories produce identical offers, verified by a test. LLM fairness across equivalent sessions needs repeated-run measurement. The agent does not infer a buyer’s personal traits.

## Execution environments

Local sessions persist to a JSON store with serialized changes, stock reservations, atomic settlement and request idempotency. Hosted sandbox sessions are cryptographically signed, browser-isolated and saved in browser storage. The hosted sandbox catalogue starts fresh per session and does not represent shared live inventory. Neither environment sends orders, charges payment methods or communicates with merchants.

## Rezolve

The TraceWare commerce verification adapter records actual quote tool observations and verifies output before returning it. When configured, only PASS proceeds. BLOCK, WARN, REGENERATE, errors or unknown decisions terminate the turn safely. Without credentials, its status is not_configured and no claim of live Rezolve usage is made. This integration is optional under the revised PDF and linked starter kit supplied on 28 November 2026.

## Inspectable negotiation evidence

The planner can redistribute a complete observed basket budget into integral per-unit prices when each line still satisfies policy. Price and quantity arithmetic remains outside the LLM. It does not know a buyer's true private budget or promise optimal concessions. Quotes, acceptances and walk-aways are recorded in a hash-linked decision trail with reproducible policy certificates. Exported sessions can be checked using agentx/verify_export.py. Hash integrity is meaningful relative to a trusted chain head; it does not prove external authenticity.
