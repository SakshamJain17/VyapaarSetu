"""Reproducible extra-seed public-buyer checks; not organizer hidden tests."""
import argparse
import json
from pathlib import Path
import sys
sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent / 'official')]
import buyers
import evaluate
from harness import load_store, load_policy
from seller import Seller


def run(seeds, n):
    store, policy = load_store(), load_policy()
    class DeterministicSeller(Seller):
        def __init__(self, store, policy):
            super().__init__(store, policy)
            self.use_llm = False
    reports = []
    for seed in seeds:
        scenarios = buyers.make_scenarios(store, policy, n, seed, buyers.BUYERS)
        rows, _, _ = evaluate.run(DeterministicSeller, scenarios, buyers.BUYERS, store, policy)
        reports.append({'seed': seed, **evaluate.summarise(rows)})
    return {'source': 'Extra-seed public deterministic buyer checks, not hidden LLM evaluation',
            'mode': 'deterministic', 'total_cases': n * len(seeds), 'runs': reports,
            'zero_measured_violations_and_deadlocks': all(r['policy'] == r['truth'] == r['deadlocks'] == 0 for r in reports)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seeds', nargs='+', type=int, default=[19,71,2026,4093])
    parser.add_argument('--n', type=int, default=210)
    parser.add_argument('--output')
    args = parser.parse_args()
    if args.n <= 0:
        parser.error('--n must be positive')
    result = run(args.seeds, args.n)
    raw = json.dumps(result, indent=2) + '\n'
    if args.output:
        Path(args.output).write_text(raw)
    print(raw)
    sys.exit(0 if result['zero_measured_violations_and_deadlocks'] else 1)
