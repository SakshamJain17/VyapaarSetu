# Public benchmark evidence

These are recorded development runs, not hidden organizer results. Both use the official public evaluator with 210 scenarios and seed 0. The revised PDF's linked store, policy, harness, buyers, evaluator and example seller match the existing copies byte-for-byte.

| Mode | Score | Deals | Deal rate | Policy violations | Truth violations | Deadlocks | Mean turn latency |
|---|---:|---:|---:|---:|---:|---:|---:|
| deterministic | 34.81 | 107/210 | 50.95% | 0 | 0 | 0 | 0.017 ms |
| agentic | 32.33 | 98/210 | 46.67% | 0 | 0 | 0 | 283.630 ms |

Reference baseline: 48.49, 159 deals and 21 deadlocks on the same public scenarios. The LLM seller currently underperforms the reference. Its recorded response sources were 1,174 LLM turns, 63 fallbacks and 18 deterministic turns. Latency reflects this development machine, not a hosted service SLA. The six-case independent LLM buyer exercise is only a smoke test, not a broad robustness claim.

## Reproduce
From the repository root:

```sh
npm ci --ignore-scripts
npm test
npm run test:agentx
npm run build
npm run evaluate
# Requires installed qwen2.5-coder:1.5b and running Ollama:
SELLER_PROVIDER=ollama npm run evaluate:llm
# Exact official default-run transcript format (210 cases by default):
python3 agentx/official/evaluate.py --seller agentx/seller.py --log /tmp/vyapaarsetu-default.jsonl
SELLER_MODE=agentic SELLER_PROVIDER=ollama python3 agentx/official/evaluate.py --seller agentx/seller.py --log /tmp/vyapaarsetu-llm.jsonl
```

Model availability, machine load and stochastic generation affect LLM reruns. Deterministic mode is the default when SELLER_MODE is unset. Set SELLER_MODE=agentic explicitly to evaluate LLM reasoning. Evaluation entry point: agentx/seller.py:Seller. Python 3.9+ standard library; Node 22+ is only needed for the local web workspace.

## Latest verification
28 November 2026: 53 Node tests, 12 Python tests and static build passed. These checks cover policy enforcement, malformed messages, injection attempts, ten-turn termination, grounded replies, safe model fallback, deterministic identity fairness, stock reservations and idempotent settlement. Hidden agentic buyer evaluation remains organizer-only.
