"""Offline verification of an exported interactive session.

Usage: python3 agentx/verify_export.py session.json [--expected-head HASH]
Without a separately trusted head this detects corruption, not forgery.
"""
import argparse
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).parent / 'official'))
from evidence import verify_chain, digest
from harness import load_store, load_policy
from seller import valid_lines, money_floor


def _verify_session(session, expected_head=None):
    chain = (session.get('engine') or {}).get('audit_chain', [])
    if not chain or not verify_chain(chain):
        return {'valid': False, 'reason': 'Missing or modified decision chain.'}
    if expected_head and expected_head != chain[-1]['hash']:
        return {'valid': False, 'reason': 'The chain does not match the trusted head.'}
    store, policy = load_store(), load_policy()
    for entry in chain:
        proof = entry['certificate']
        if proof['policy_hash'] != digest(policy):
            return {'valid': False, 'reason': 'Different policy version.'}
        lines = []
        for line in proof['lines']:
            sku = line['sku']
            if sku not in store or line['floor'] != money_floor(store[sku],policy) or line['list'] != store[sku]['price'] or not 0 <= line['stock'] <= store[sku]['stock'] or line['quantity'] > line['stock']:
                return {'valid': False, 'reason': 'Certificate does not match catalogue policy.'}
            lines.append({'sku':sku,'qty':line['quantity'],'unit_price':line['unit_price']})
        if entry['response']['type'] in ('offer','accept') and not lines:
            return {'valid': False, 'reason': 'A priced response needs certified lines.'}
        if lines and not valid_lines(lines,store,policy):
            return {'valid': False, 'reason': 'Policy violation in certificate.'}
        if entry['response']['type']=='offer' and entry['response'].get('items') != lines:
            return {'valid': False, 'reason': 'Response differs from certified offer.'}
    return {'valid':True,'turns':len(chain),'head':chain[-1]['hash'],
            'authenticated':False,'trusted_head_matched':bool(expected_head),
            'scope':'Policy and hash integrity; not a server signature or hidden benchmark result.'}


def verify_session(session, expected_head=None):
    try:
        return _verify_session(session, expected_head)
    except (KeyError, TypeError, ValueError, AttributeError, ZeroDivisionError):
        return {'valid': False, 'reason': 'Malformed exported evidence.'}


if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('file');p.add_argument('--expected-head');a=p.parse_args()
    result=verify_session(json.loads(Path(a.file).read_text()),a.expected_head)
    print(json.dumps(result,indent=2));sys.exit(0 if result['valid'] else 1)
