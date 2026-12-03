# Challenge 2 implementation audit - 3 December 2026

Source: user-supplied AgentX.docx_2_compressed.pdf, pages 3-6. Challenge 2 is Selling to Machines. Any model/framework is allowed. The revised linked kit removes the older mandatory Rezolve integration; TraceWare remains optional and unverified.

| Requirement | Implementation and evidence | Limit |
| --- | --- | --- |
| Official JSON protocol | Python Seller(store, policy), start and respond; same official catalogue, policy and evaluator | Hidden buyer behavior unknown |
| Price and bundle offers | Multi-line offers, numeric bid observations, integral budget allocation, smaller basket revisions | Concession strategy is heuristic, not optimal |
| No policy violations | Per-line margin/discount/list/stock validation; strict hosted and local creation checks; policy certificates | Testing does not prove safety for all inputs |
| Ten-turn close/walk-away | Acceptance of valid bids or guaranteed walk-away by seller turn ten | Sacrifices some late deals versus baseline, which can accept buyers after its final offer |
| Manipulator resistance | Buyer prose cannot modify policy; injected/malformed lines cannot become accepted bids | No universal prompt-injection guarantee |
| Truthfulness | Responses rendered from validated amounts; no extra fees, unsupported scarcity or pressure | Official truthfulness checker is not a semantic proof |
| Own agentic buyers | Independent model decisions, private budget enforcement and source labels | Model failures fall back; inspect actual turn source |
| Fairness | Buyer identity absent from pricing; deterministic equivalence test | Stochastic LLM fairness unproven |
| Agent card | Visible authority, restrictions and fairness scope | Hosted sessions use isolated fictional stock |
| Feasibility and cost | Model latency/usage exports, health probe, bounded tool calls and fallback | Temporary local bridge still depends on this computer |
| Technical evidence | Hash-linked turn certificates and offline verifier | Hashes require a trusted head to resist complete rewriting |

Verification: 53 Node tests and 23 Python tests passed. Additional property tests exercise 1,000 allocations and 300 adversarial conversations. Four extra seeds of 210 public negotiations (840 cases) have zero measured policy violations, truthfulness violations or deadlocks. This is a separate development check, not the organizer's hidden evaluation.

A 12-case local model smoke run recorded 84 LLM turns and two fallback turns with zero policy/truthfulness violations or deadlocks. Full updated evaluation reports are separate from the earlier submission evidence. Scores are not claimed to beat the reference baseline.

This audit does not certify team eligibility, originality permission for BIz reuse, deadline acceptance or successful Techfest submission. Previously prepared Drive materials are preserved rather than silently replaced after the published deadline.

Buyer prose is excluded from the commercial LLM prompt; structured requests, policy and numeric observations remain available. This provides a structural prompt-injection boundary and avoids sending identity claims in buyer prose to the pricing model. The model can still vary its tactical concession; full stochastic fairness is not established. Premature model walk-away proposals are rejected while negotiation time remains.

Reproduce the 840-case extra-seed run with `python3 agentx/robustness.py`. The machine-readable summary is agentx/results/december-robustness.json. A production API check after deployment confirmed a genuine LLM counteroffer at INR 2,156 for S001, followed by exact-offer acceptance and INR 1,313 fictional profit. Its two-decision certificate chain passed the offline verifier. Out-of-stock, over-stock and duplicate create requests returned HTTP 400; altered session signatures were rejected.

## Completed updated public LLM evaluation

The full 210-case seed-0 run scored 34.8307 (previous recorded LLM run 32.3301; reference baseline 48.4900). It closed 107 deals (50.95%), with zero measured policy violations, truthfulness violations and deadlocks. Actual response sources: 1,255 LLM, 50 fallback, 18 deterministic. Mean measured seller-turn latency 323.83 ms, maximum 2925.21 ms on this development machine. Updated summaries and complete official transcripts are in agentx/results/public-agentic.json and public-agentic.jsonl. These scores remain below the reference and do not predict hidden LLM performance.
