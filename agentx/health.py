"""Bounded, credential-safe reachability probes; never generate model tokens."""
import json
import os
import time
import urllib.request

_CACHE = None


def model_health():
    global _CACHE
    if _CACHE and time.monotonic() - _CACHE[0] < 20:
        return _CACHE[1]
    if os.environ.get('SELLER_PROVIDER') != 'ollama' and (os.environ.get('INCEPTION_API_KEY') or os.environ.get('AI_GATEWAY_API_KEY')):
        return {'status': 'configured_unverified', 'available': None,
                'detail': 'Provider configured; successful generation must be confirmed in a turn.'}
    base = os.environ.get('OLLAMA_URL', 'http://127.0.0.1:11434').rstrip('/')
    token = os.environ.get('SELLER_LOCAL_PROXY_TOKEN')
    headers = {'Authorization': 'Bearer ' + token} if token else {}
    route = '/health' if token else '/api/tags'
    try:
        with urllib.request.urlopen(urllib.request.Request(base + route, headers=headers), timeout=3) as response:
            data = json.load(response)
        model = os.environ.get('SELLER_MODEL', 'qwen2.5-coder:1.5b')
        ready = bool(data.get('available')) if token else any(m.get('name') == model for m in data.get('models', []))
        result = {'status': 'reachable' if ready else 'unavailable', 'available': ready,
                  'detail': 'Model endpoint reachable; turn labels confirm actual LLM use.' if ready else 'Model unavailable. Guarded deterministic fallback remains available.'}
    except Exception:
        result = {'status': 'unavailable', 'available': False,
                  'detail': 'Model connection unavailable. Guarded deterministic fallback remains available.'}
    _CACHE = (time.monotonic(), result)
    return result
