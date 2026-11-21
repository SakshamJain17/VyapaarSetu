# AgentX — requirements and implementation gap

Source checked 21 November 2026: https://techfest.org/media/compiProbStatement/AgentX.docx_1_compressed.pdf

## Selected challenge
Challenge 2, Selling to Machines. Teams enter one challenge. Challenge 1 instead predicts shopping filters word by word, searches early, commits with confidence, handles corrections and is scored on earliness, accuracy, wrong commits and wasted searches.

## Challenge 2 mandatory functionality
- Negotiate prices and bundles over the official JSON protocol.
- Enforce minimum category margins, maximum discount and available stock on every offer and acceptance.
- Close or walk away within ten rounds.
- Resist fake competitor quotes and injected buyer instructions.
- Ground all price and stock claims in store records. No hidden fees, invented scarcity or pressure tactics.
- Use the official store.csv, policy.json, harness.py and evaluate.py. Inspect their actual schema before writing the adapter.
- Development buyers are cooperative, hard-bargaining and manipulative rule-based bots. Final evaluation uses approximately 200 negotiations with hidden LLM-based buyer agents.
- Score deal rate together with retained margin, policy violations, deadlocks and truthfulness.
- Stretch goals include agentic test buyers, equivalent offers for equivalent buyer needs, and an agent capability card.

## Implemented development sequence
1. Load the official catalogue and policy. Add selling price, category policy and exact monetary arithmetic.
2. Build a deterministic validator for all offers, bundle allocations and acceptance decisions.
3. Implement persistent negotiation sessions and a bounded counteroffer strategy.
4. Add stock reservation, safe settlement and retry handling.
5. Integrate the official protocol and evaluate against starter and adversarial buyers.
6. Add a negotiation console with offers, policy evidence, transcripts and evaluation metrics.

The seller now implements the official Python protocol, model-directed tool actions, policy validation, bundle revisions, local stock reservations, settlement, transcript export and separate public evaluator reports. The prior inventory workflow remains available as a supporting tool. Live Rezolve verification is pending the team’s Labs credentials. Public deterministic and LLM performance remain below the starter baseline and need optimization before submission. Both 210-case runs have zero measured policy violations, truthfulness violations and deadlocks.

## Submission
- Registration and Round 1 deadline: 30 November 2026, 11:59 PM IST.
- Abstract up to 500 words covering impact, cost estimate, innovation and build summary.
- Three-minute demo video.
- Repository link and public development-set outputs.
- Include the one-page architecture note referenced in the technical-depth scorecard.
- Put the material in one Google Drive folder. The team leader submits its link through Techfest.
- Results by 5 December. Top eight teams per challenge reach finals on 16–18 December at IIT Bombay.
- Finals use a ten-minute presentation and five-minute Q&A.
- Score weights: benchmark 25, technical depth 20, robustness 15, innovation 15, feasibility/cost/scale 15, presentation/Q&A 10. Round 1 is rescaled from 90 to 100. Final combined score is 30% Round 1 and 70% Round 2.
- Students enrolled in Indian institutions, age 18+, teams of one to four.
- Original team work required. Review prior-code eligibility and attribution through the Techfest portal Doubt section. Organizers may update rules.

## Release status
The public site includes an interactive Python seller sandbox using signed browser-isolated sessions. Local Node mode adds a durable shared inventory ledger and session service. The separate original inventory workspace runs locally. The repository URL is historical and does not define the current competition scope.

## Starter-kit requirement discovered during implementation

The official README explicitly requires at least one Rezolve Labs capability. The implemented TraceWare commerce verification adapter must be configured with the team’s API key and merchant ID and exercised successfully before claiming compliance. The public score also must exceed 60% of the reference baseline on the hidden run to qualify for shortlisting. No hidden-run result is available locally.
