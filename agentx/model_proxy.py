"""Authenticated, bounded local Ollama bridge for the hosted demonstration."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import hmac
import json
import os
import secrets
import threading
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
TOKEN_FILE = ROOT / '.data/agentx-model-proxy.token'
TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True)
if not TOKEN_FILE.exists():
    descriptor = os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, 'w') as output:
        output.write(secrets.token_hex(32))
TOKEN = TOKEN_FILE.read_text().strip()
SLOTS = threading.BoundedSemaphore(2)
MODEL = os.environ.get('SELLER_MODEL', 'qwen2.5-coder:1.5b')


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send_json(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != '/health':
            return self.send_json(404, {'error': 'Unsupported route'})
        if not hmac.compare_digest(self.headers.get('Authorization', ''), 'Bearer ' + TOKEN):
            return self.send_json(401, {'error': 'Unauthorized'})
        try:
            with urllib.request.urlopen('http://127.0.0.1:11434/api/tags', timeout=2) as result:
                models = json.load(result).get('models', [])
            ready = any(m.get('name') == MODEL for m in models)
            return self.send_json(200, {'available': ready})
        except Exception:
            return self.send_json(200, {'available': False})

    def do_POST(self):
        if self.path != '/api/chat':
            return self.send_json(404, {'error': 'Unsupported route'})
        supplied = self.headers.get('Authorization', '')
        if not hmac.compare_digest(supplied, 'Bearer ' + TOKEN):
            return self.send_json(401, {'error': 'Unauthorized'})
        if not SLOTS.acquire(blocking=False):
            return self.send_json(429, {'error': 'Local model is busy'})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 50000:
                raise ValueError('Invalid request size')
            body = json.loads(self.rfile.read(size))
            messages = body.get('messages')
            if not isinstance(messages, list) or not 1 <= len(messages) <= 12:
                raise ValueError('Invalid message list')
            for message in messages:
                if not isinstance(message, dict) or message.get('role') not in ('system', 'user', 'assistant') or not isinstance(message.get('content'), str) or len(message['content']) > 12000:
                    raise ValueError('Invalid model message')
            payload = {'model': MODEL, 'messages': messages, 'stream': False, 'format': 'json',
                       'options': {'temperature': 0.1, 'num_predict': 240, 'num_ctx': 4096}}
            request = urllib.request.Request('http://127.0.0.1:11434/api/chat', json.dumps(payload).encode(), {'Content-Type': 'application/json'})
            with urllib.request.urlopen(request, timeout=25) as result:
                self.send_json(200, json.load(result))
        except ValueError as error:
            self.send_json(400, {'error': str(error)})
        except Exception:
            self.send_json(503, {'error': 'Local model unavailable'})
        finally:
            SLOTS.release()


if __name__ == '__main__':
    port = int(os.environ.get('MODEL_PROXY_PORT', '4175'))
    print(f'Authenticated model bridge listening on 127.0.0.1:{port}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
