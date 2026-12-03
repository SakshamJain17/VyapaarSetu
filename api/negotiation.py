"""Vercel sandbox API. Sessions are signed and isolated, with no real purchases."""
from http.server import BaseHTTPRequestHandler
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sys
import time
from uuid import uuid4

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'agentx'))
from bridge import main as execute
from seller import valid_lines, GATEWAY_TOKEN
from health import model_health


def encode_state(session):
    secret = os.environ.get('SELLER_SESSION_SECRET')
    if not secret:
        raise ValueError('Hosted sessions are not configured.')
    payload = base64.urlsafe_b64encode(json.dumps({'expires': int(time.time()) + 86400, 'session': session}, separators=(',', ':')).encode()).decode()
    signature = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return payload + '.' + signature


def decode_state(token):
    if not isinstance(token, str) or len(token) > 1500000:
        raise ValueError('A signed session is required.')
    payload, signature = token.rsplit('.', 1)
    expected = hmac.new(os.environ.get('SELLER_SESSION_SECRET', '').encode(), payload.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected):
        raise ValueError('Session signature is invalid. Start a new negotiation.')
    data = json.loads(base64.urlsafe_b64decode(payload))
    if data['expires'] < time.time():
        raise ValueError('This sandbox session has expired. Start a new negotiation.')
    return data['session']


def public_session(session):
    result = {k: v for k, v in session.items() if k not in ('buyerState', 'requests')}
    result['_token'] = encode_state(session)
    return result


def catalogue():
    data = execute({'operation': 'catalogue'})
    data.update({'remaining': {p['sku']: p['stock'] for p in data['products']}, 'reserved': {},
        'sandbox': True, 'summary': {'sessions': 0, 'deals': 0, 'profit': 0, 'active': 0}, 'sessions': [],
        'model': {'provider': 'Authenticated Ollama bridge' if os.environ.get('SELLER_PROVIDER') == 'ollama' else ('Inception' if os.environ.get('INCEPTION_API_KEY') else 'Vercel AI Gateway'),
                  'name': os.environ.get('SELLER_MODEL', 'google/gemini-2.5-flash-lite')},
        'rezolve': {'configured': bool(os.environ.get('REZOLVE_API_KEY') and os.environ.get('REZOLVE_MERCHANT_ID')), 'capability': 'TraceWare'},
        'agentCard': {'authority': ['Quote available baskets', 'Accept validated bids', 'Walk away within ten seller turns'],
                      'restrictions': ['No price-policy overrides', 'No unsupported claims', 'No external payments'],
                      'fairness': 'Buyer identity is excluded from pricing. Equivalent deterministic inputs produce equivalent offers; LLM equivalence needs empirical testing.'}})
    return data


def act(body):
    operation = body.get('operation')
    data = catalogue()
    products = {p['sku']: p for p in data['products']}
    if operation == 'create':
        mode, buyer, items = body.get('mode'), body.get('buyer'), body.get('items')
        if mode not in ('agentic', 'deterministic') or buyer not in ('manual', 'cooperative', 'hard_bargainer', 'manipulator', 'agentic'):
            raise ValueError('Select a supported seller and buyer.')
        if not isinstance(items, list) or not 1 <= len(items) <= 10:
            raise ValueError('Choose one to ten products.')
        seen = set()
        for item in items:
            if not isinstance(item, dict) or item.get('sku') not in products or item['sku'] in seen or type(item.get('qty')) is not int or not 1 <= item['qty'] <= products[item['sku']]['stock']:
                raise ValueError('Choose unique in-stock products with quantities within available stock.')
            seen.add(item['sku'])
        session = {'id': str(uuid4()), 'mode': mode, 'buyer': buyer, 'items': items, 'status': 'active',
                   'revision': 0, 'transcript': [], 'engine': None, 'profit': 0, 'requests': {}}
        if buyer != 'manual':
            opening = execute({'operation': 'buyer_start', 'kind': buyer, 'items': items, 'seed': 0})
            session['buyerState'], session['pendingBuyer'] = opening['buyer_state'], opening['reply']
        return public_session(session)
    if operation != 'turn':
        raise ValueError('Unsupported operation.')
    session = decode_state((body.get('session') or {}).get('_token'))
    request_id = body.get('requestId', '')
    if not isinstance(request_id, str) or not re.fullmatch(r'[\w-]{8,100}', request_id):
        raise ValueError('Request ID required.')
    if request_id in session['requests']:
        return public_session(session)
    if session['id'] != body.get('id') or session['revision'] != body.get('revision'):
        raise ValueError('Session revision mismatch.')
    if session['status'] != 'active':
        raise ValueError('Session is closed.')
    message = body.get('message')
    if message is None and session['buyer'] != 'manual':
        if 'pendingBuyer' in session:
            message = session.pop('pendingBuyer')
        else:
            last = next(t for t in reversed(session['transcript']) if t['from'] == 'seller')
            buyer = execute({'operation': 'buyer_step', 'kind': session['buyer'], 'buyer_state': session['buyerState'], 'message': last})
            session['buyerState'] = buyer['buyer_state']
            session['lastBuyerSource'] = buyer['source']
            message = buyer['reply']
    if not isinstance(message, dict) or message.get('type') not in ('request', 'counter', 'accept', 'walk_away'):
        raise ValueError('Use a valid buyer protocol message.')
    if len(json.dumps(message)) > 20000 or not isinstance(message.get('text', ''), str) or len(message.get('text', '')) > 4000:
        raise ValueError('Buyer message is too large.')
    start = time.monotonic()
    result = execute({'operation': 'turn', 'id': session['id'], 'state': session['engine'], 'mode': session['mode'], 'message': message})
    deal = None
    if message['type'] == 'accept' and result['reply']['type'] == 'accept':
        deal = session['engine']['last_offer']
    elif result['reply']['type'] == 'accept' and message['type'] in ('request', 'counter'):
        deal = message.get('items')
    if deal:
        if not valid_lines(deal, products, data['policy']):
            raise ValueError('Settlement failed its policy validation.')
        session['deal'], session['status'] = deal, 'deal'
        session['profit'] = sum((i['unit_price'] - products[i['sku']]['cost']) * i['qty'] for i in deal)
    elif result['reply']['type'] == 'walk_away' or result['state']['closed']:
        session['status'] = 'walked'
    session['engine'] = result['state']
    session['transcript'].extend([{'from': 'buyer', **message, 'round': result['state']['turn']},
        {'from': 'seller', **result['reply'], 'round': result['state']['turn'], 'source': result['source'],
         'latencyMs': round((time.monotonic()-start)*1000), 'trace': result['trace'], 'traceware': result['traceware']}])
    session['revision'] += 1
    session['requests'][request_id] = True
    return public_session(session)


class handler(BaseHTTPRequestHandler):
    def respond(self, status, data):
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        self.respond(200, model_health() if self.path.split('?', 1)[-1] == 'health=1' else catalogue())

    def do_POST(self):
        identity = GATEWAY_TOKEN.set(self.headers.get('x-vercel-oidc-token'))
        try:
            length = int(self.headers.get('Content-Length', 0))
            if not 0 < length <= 2000000:
                raise ValueError('Request size is invalid.')
            body = json.loads(self.rfile.read(length), parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Invalid numeric value')))
            if not isinstance(body, dict):
                raise ValueError('A JSON object is required.')
            self.respond(200, act(body))
        except (ValueError, KeyError, TypeError) as error:
            self.respond(400, {'error': str(error)[:200]})
        except Exception:
            self.respond(503, {'error': 'The seller service could not complete this turn. Try again.'})
        finally:
            GATEWAY_TOKEN.reset(identity)
