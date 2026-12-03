"""JSON stdin/stdout bridge used by the Node API. No model text reaches stdout."""
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE / 'official'))
from harness import load_store, load_policy
from seller import Seller, money_floor
from buyers import BUYERS, make_scenarios
from agentic_buyers import AgenticBuyer
from health import model_health
import random


def main(payload):
    store, policy = load_store(), load_policy()
    operation = payload.get('operation', 'catalogue')
    if operation == 'health':
        return model_health()
    if operation == 'catalogue':
        return {'products': [dict(row, floor=money_floor(row, policy)) for row in store.values()], 'policy': policy}
    if operation in ('buyer_start', 'buyer_step'):
        kind = payload.get('kind', 'cooperative')
        classes = dict(BUYERS, agentic=AgenticBuyer)
        if kind not in classes:
            raise ValueError('Unknown buyer type')
        if operation == 'buyer_start':
            scenarios = make_scenarios(store, policy, 12, int(payload.get('seed', 0)))
            scenario = next((s for s in scenarios if s['buyer'] == kind), scenarios[0])
            scenario['items'] = payload['items']
        else:
            scenario = payload['buyer_state']['scenario']
        buyer = classes[kind](scenario, store, random.Random(scenario['seed']))
        if operation == 'buyer_step':
            buyer.basket = payload['buyer_state']['basket']
            reply = buyer.respond(payload['message'])
        else:
            reply = buyer.open()
        return {'reply': reply, 'buyer_state': {'scenario': scenario, 'basket': buyer.basket}, 'source': getattr(buyer, 'last_source', 'deterministic')}
    remaining = payload.get('remaining', {})
    for sku, row in store.items():
        if sku in remaining:
            row['stock'] = max(0, min(row['stock'], remaining[sku]))
    seller = Seller(store, policy)
    seller.start(payload.get('id', 'session'))
    if payload.get('state'):
        seller.restore(payload['state'])
    seller.use_llm = payload.get('mode') == 'agentic'
    reply = seller.respond(payload.get('message'))
    return {'reply': reply, 'state': seller.state(), 'trace': [entry for entry in seller.trace if entry.get('turn') == seller.turn],
            'source': seller.last_source, 'usage': seller.usage, 'traceware': seller.traceware}


if __name__ == '__main__':
    try:
        print(json.dumps(main(json.load(sys.stdin)), ensure_ascii=False, allow_nan=False))
    except Exception as error:
        print(json.dumps({'error': str(error)}))
        sys.exit(1)
