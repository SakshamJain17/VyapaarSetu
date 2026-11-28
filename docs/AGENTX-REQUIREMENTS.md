# AgentX — requirements and implementation gap

Source rechecked 28 November 2026: user-supplied AgentX.docx_2_compressed.pdf and its linked Challenge 2 starter kit (Drive file 1qaeyjnDfP5aSx8Pn4nVtfWtjAGyO0hjj).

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

The seller now implements the official Python protocol, model-directed tool actions, policy validation, bundle revisions, local stock reservations, settlement, transcript export and separate public evaluator reports. The prior inventory workflow remains available as a supporting tool. Optional TraceWare live usage is not verified; the revised linked kit no longer requires Rezolve Labs. Public deterministic and LLM performance remain below the starter baseline and need optimization before submission. Both 210-case runs have zero measured policy violations, truthfulness violations and deadlocks.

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

## Revised starter-kit verification

The supplied revised PDF links to a different Challenge 2 archive. Its store.csv, policy.json, harness.py, buyers.py, evaluate.py and example_seller.py are byte-for-byte identical to agentx/official. The README removes mandatory Rezolve Labs usage and the capabilities-list deliverable. The repository preserves the earlier README as historical provenance; it is superseded on these points by the revised kit. A public score above 60% of the baseline does not establish hidden qualification: the threshold applies to the organizer's hidden run.

## Prepared package

submission/agentx-2026 contains the abstract, one-page architecture PDF, evidence, repository/demo links, agent card, provenance disclosures and a team-leader checklist. The video is intentionally excluded. Team identity, registration, eligibility, prior-code permission, folder access and final portal submission remain team-controlled and unverified.
