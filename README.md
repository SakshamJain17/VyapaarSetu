# VyapaarSetu — AgentX Seller

An agentic seller for IIT Bombay Techfest AgentX Challenge 2, Selling to Machines. Build a basket, send a buyer agent, inspect the model’s tools, and follow the policy-validated negotiation to a deal or a walk-away.

The complete original BIz source and Git history are retained. Official starter-kit files are attributed and unmodified in agentx/official. The new seller is implemented in agentx/seller.py.

## Run

Requires Node.js 22+ and Python 3.9+.

```sh
npm ci --ignore-scripts
npm run dev
```

Open http://localhost:4173/seller.html for the negotiation arena. The landing page is at /. The earlier inventory workflow remains at /workspace.html. Original BIz tools remain at /legacy.html and /dashboard.html with their separate illustrative cafe data.

For agentic mode, use an installed Ollama model and running Ollama server. The default is qwen2.5-coder:1.5b. Set SELLER_MODEL to another installed compatible model, or set INCEPTION_API_KEY for Inception. The current hosted demo uses an authenticated bridge to local Ollama. It requires the model bridge, tunnel and this computer to stay online. AI Gateway with per-request OIDC and google/gemini-2.5-flash-lite is also supported, but this Vercel account currently requires a billing card before serving Gateway requests. The UI labels actual LLM decisions and deterministic fallback separately.

## Seller features

- Official 100-product store, category margin rules, maximum discount and ten-round protocol.
- Multi-product bundles, counteroffers, smaller-basket revisions, acceptance and walk-away.
- LLM-directed catalogue, policy and bid-review tools with bounded execution and deterministic price validation.
- Prompt-injection resistance through fixed authoritative policy and validation outside the model.
- Tool-rendered grounded replies, with no invented prices, scarcity, fees or claims.
- Cooperative, hard-bargaining, manipulative, manual and independent LLM buyers.
- Local persistent sessions, active stock reservations, settlement, stale-revision checks and durable retry IDs.
- Signed browser-isolated hosted sandbox sessions.
- Tool traces, measured latency, token counts in exports, session history, transcript export and an agent card.
- Swiss poster interface with animated offers and optional falling-currency canvas, plus reduced-motion support.

## Validate and evaluate

```sh
npm test
npm run test:agentx
npm run build
npm run evaluate
npm run evaluate:llm
python3 agentx/official/harness.py --seller agentx/seller.py --buyer manipulator --seed 3
SELLER_MODE=agentic python3 agentx/official/evaluate.py --seller agentx/seller.py --n 6 --log /tmp/llm-transcripts.jsonl
SELLER_MODE=agentic python3 agentx/official/evaluate.py --seller agentx/seller.py --buyers agentx/agentic_buyers.py --n 6
```

The adapter defaults to deterministic mode for reproducible command-line baseline comparison. SELLER_MODE=agentic enables the model loop. Interactive sessions select the mode directly. The official public evaluator is not the hidden competition evaluation. Reports under agentx/results record actual source, sample size and observed model/fallback turns. Public performance still needs improvement against the starter baseline; see the current measured reports rather than assuming benchmark superiority.

## Optional Rezolve integration

The revised AgentX PDF supplied on 28 November 2026 links to a starter kit whose README removes the former mandatory Rezolve Labs requirement. Its technical files match the existing kit. TraceWare remains optional: its adapter fails closed when configured verification rejects or cannot verify a reply. Live service usage is not verified or claimed. See submission/agentx-2026 for the prepared non-video submission materials and remaining team-controlled checks.

## Hosting and persistence

Local persistent data is stored under .data and ignored by Git. One Node process owns those files. Hosted seller sessions are signed and isolated per browser, with a fresh fictional catalogue per case. They do not reserve shared physical merchant stock. The hosted API requires SELLER_SESSION_SECRET, generated during deployment. The Vercel function can read x-vercel-oidc-token per request for Gateway mode. The current Ollama bridge uses a separate server-side secret and a fixed model endpoint. Neither credential reaches browser storage. The frontend contains no model API keys. Do not use this sandbox for real orders or payments.

The original inventory monitor still runs locally. It has a separate data model and requires the Node server. A static frontend upload alone cannot host that durable inventory service.

## Competition materials

Read docs/AGENTX-REQUIREMENTS.md, docs/AGENT-CARD.md and docs/ARCHITECTURE.md. Include the abstract, three-minute demo, repository link, public outputs and architecture note in the organizer’s submission folder. Disclose the BIz foundation and retain the official starter-kit attribution. Original event files AGENTS.md, CLAUDE.md, RULES.md and team.json remain historical provenance. Enter the current team’s actual information on the competition portal.

## Hosted model bridge

The current hosted demo routes model requests through a temporary Cloudflare tunnel to a loopback-only, bearer-authenticated Ollama bridge. The bridge allows only bounded chat requests to the configured model. It exposes no inventory routes or arbitrary Ollama management endpoints. Unauthenticated requests return 401. The bridge token lives in an ignored .data file and the Vercel encrypted environment. No token is committed.

To restart the same local bridge, run python3 agentx/model_proxy.py. A replacement quick tunnel receives a new hostname, which must be updated in the Vercel OLLAMA_URL setting. For independent always-on hosting, configure cloud model access or host the model bridge on an always-on server. The current temporary bridge is an explicit demo dependency.

## Advanced negotiation evidence

- Numeric bid-history observations and integral bundle budget allocation, bounded by policy and previous quotes.
- Per-turn policy certificates and hash-linked decision records, exported with the session.
- Offline verification: `python3 agentx/verify_export.py session.json --expected-head HASH`. Without a trusted head this checks integrity, not authenticity.
- A real model-connection probe, clear fallback labels, and strict stock checks at session creation.
- Property tests cover 1,000 basket allocations and 300 adversarial conversations; additional public-bot seeds test generalization. These do not substitute for hidden LLM evaluation.

The original Buildathon freeze remains historical. Current improvements are developed on agentx-development; no new commits are made to main.

Latest December public LLM run: 34.83 versus reference 48.49, 107/210 deals, zero measured policy/truthfulness violations and deadlocks. Recorded sources: 1,255 LLM turns, 50 fallback, 18 deterministic. This improves the earlier 32.33 LLM run but remains below baseline. See docs/AGENTX-DECEMBER-AUDIT.md.
