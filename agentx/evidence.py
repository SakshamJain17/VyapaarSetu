"""Recomputable policy certificates and a hash-linked decision trail.

Hashes detect editing relative to a trusted chain head, not authenticity by
an external authority. Hosted session HMAC provides a separate integrity layer.
"""
import hashlib
import json
import math


def canonical(value):
    if isinstance(value, float) and not math.isfinite(value):
        return {'invalid_number': str(value)}
    if isinstance(value, dict):
        return {str(k): canonical(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [canonical(v) for v in value]
    return value


def digest(value):
    value = canonical(value)
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()).hexdigest()


def certificate(items, store, policy, floor):
    checks = []
    for line in items or []:
        row = store[line['sku']]
        checks.append({'sku': line['sku'], 'quantity': line['qty'], 'unit_price': line['unit_price'],
                       'floor': floor(row, policy), 'list': row['price'], 'stock': row['stock'],
                       'margin': round((line['unit_price'] - row['cost']) / line['unit_price'], 6)})
    return {'policy_hash': digest(policy), 'catalogue_hash': digest(store), 'lines': checks}


def append_decision(chain, turn, request, reply, proof):
    entry = {'turn': turn, 'previous_hash': chain[-1]['hash'] if chain else '0' * 64,
             'request_hash': digest(request), 'response': reply, 'certificate': proof}
    return {**entry, 'hash': digest(entry)}


def verify_chain(chain):
    previous = '0' * 64
    for entry in chain:
        data = {k: v for k, v in entry.items() if k != 'hash'}
        if entry.get('previous_hash') != previous or entry.get('hash') != digest(data):
            return False
        previous = entry['hash']
    return True
