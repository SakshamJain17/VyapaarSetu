"""Run the official public evaluator and emit a machine-readable report."""
import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'official'))
import evaluate
import buyers
from harness import load_store, load_policy, load_class


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--n', type=int, default=210)
    parser.add_argument('--seed', type=int, default=0)
    parser.add_argument('--agentic', action='store_true')
    parser.add_argument('--output', default=str(ROOT / 'results/public-deterministic.json'))
    args = parser.parse_args()
    if args.agentic:
        os.environ['SELLER_MODE'] = 'agentic'
    store, policy = load_store(), load_policy()
    scenarios = buyers.make_scenarios(store, policy, args.n, args.seed, buyers.BUYERS)
    seller_cls = load_class(str(ROOT / 'seller.py'), 'Seller')
    sources = {}
    class TrackedSeller(seller_cls):
        def respond(self, message):
            result = super().respond(message)
            sources[self.last_source] = sources.get(self.last_source, 0) + 1
            return result
    rows, transcripts, times = evaluate.run(TrackedSeller, scenarios, buyers.BUYERS, store, policy)
    baseline_cls = load_class(str(ROOT / 'official/example_seller.py'), 'Seller')
    baseline_rows, _, _ = evaluate.run(baseline_cls, scenarios, buyers.BUYERS, store, policy)
    report = {'source': 'Official public starter-kit evaluator; hidden evaluation not run',
              'mode': 'agentic' if args.agentic else 'deterministic', 'seed': args.seed, 'observedSources': sources,
              'seller': evaluate.summarise(rows), 'baseline': evaluate.summarise(baseline_rows),
              'latencyMs': {'mean': sum(times) / len(times) * 1000, 'max': max(times) * 1000},
              'byBuyer': {name: evaluate.summarise([r for r in rows if r['buyer'] == name]) for name in buyers.BUYERS}}
    target = Path(args.output)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2) + '\n')
    target.with_suffix('.jsonl').write_text(''.join(json.dumps({**row, 'transcript': transcript['transcript']}) + '\n' for row, transcript in zip(rows, transcripts)))
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
