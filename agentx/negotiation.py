"""Numeric-only opponent observations and policy-constrained bundle allocation.

Bid history is evidence of offers, never proof of a private reservation price.
No buyer identity, prose, scenario seed, or hidden buyer state enters this planner.
"""
import math


def observe_bid(items, wanted, store):
    if not isinstance(items, list):
        return None
    clean = {}
    for line in items:
        if not isinstance(line, dict):
            return None
        sku, qty, price = line.get('sku'), line.get('qty'), line.get('unit_price')
        if not isinstance(sku, str) or sku not in wanted or sku in clean or qty != wanted[sku] or type(qty) is not int:
            return None
        if type(price) not in (int, float) or not math.isfinite(price) or not 0 < price <= store[sku]['price']:
            return None
        clean[sku] = price * qty
    if set(clean) != set(wanted):
        return None
    return sum(clean.values())


def allocate_bundle(wanted, store, floors, budget, ceilings=None):
    """Find an integral per-unit allocation within a basket budget and policy.

    Quantities create indivisible price steps. Unspendable remainder is retained
    by the buyer; the quoted total never exceeds budget, floor or previous quotes.
    """
    upper = {s: min(store[s]['price'], (ceilings or {}).get(s, store[s]['price'])) for s in wanted}
    base = sum(floors[s] * q for s, q in wanted.items())
    if budget < base or any(upper[s] < floors[s] for s in wanted):
        return None
    room = sum((upper[s] - floors[s]) * q for s, q in wanted.items())
    extra = min(max(0, math.floor(budget - base)), room)
    fraction = extra / room if room else 0
    prices = {s: floors[s] + math.floor((upper[s] - floors[s]) * fraction) for s in wanted}
    left = math.floor(budget - sum(prices[s] * q for s, q in wanted.items()))
    for s in sorted(wanted, key=lambda s: (wanted[s], s)):
        increment = min(upper[s] - prices[s], left // wanted[s])
        prices[s] += increment
        left -= increment * wanted[s]
    return [{'sku': s, 'qty': wanted[s], 'unit_price': prices[s]} for s in sorted(wanted)]


def plan_offer(wanted, store, floors, history, turn, ceilings=None):
    listed = sum(store[s]['price'] * q for s, q in wanted.items())
    minimum = sum(floors[s] * q for s, q in wanted.items())
    # Fast enough to reach the floor before the final decision turn; patient
    # enough to retain surplus while the observed numeric bids are increasing.
    concession = min(1.0, 0.25 + (turn - 1) * 0.15)
    if turn >= 8:
        concession = 1.0
    target = listed - (listed - minimum) * concession
    latest = history[-1]['total'] if history else None
    pace = max(0, history[-1]['total'] - history[-2]['total']) if len(history) > 1 else 0
    candidates = [('time_concession', target)]
    if latest is not None and latest >= minimum:
        # A counter at the observed total repairs per-item margin conflicts
        # without pretending an invalid line-level buyer bid was accepted.
        candidates.append(('budget_reallocation', latest))
    reason, budget = min(candidates, key=lambda candidate: candidate[1])
    if reason == 'time_concession':
        lines = [{'sku': s, 'qty': wanted[s], 'unit_price': max(floors[s], min(
            math.ceil(store[s]['price'] - (store[s]['price'] - floors[s]) * concession),
            (ceilings or {}).get(s, store[s]['price'])))} for s in sorted(wanted)]
    else:
        lines = allocate_bundle(wanted, store, floors, max(minimum, budget), ceilings)
    return lines, {'method': reason, 'observed_bid_count': len(history),
                   'latest_observed_total': latest, 'observed_concession': pace,
                   'basket_floor': minimum, 'list_total': listed,
                   'target_total': sum(i['qty'] * i['unit_price'] for i in lines),
                   'private_budget_known': False}
