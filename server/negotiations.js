import {spawn} from 'node:child_process';
import {readFile, mkdir, writeFile, rename} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {randomUUID, createHash} from 'node:crypto';

function demand(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), {status});
}

export function runBridge(input, root = process.cwd()) {
  return new Promise((resolveResult, reject) => {
    const child = spawn(process.env.PYTHON || 'python3', [resolve(root, 'agentx/bridge.py')], {cwd: root, stdio: ['pipe', 'pipe', 'pipe']});
    let stdout = '';
    const timer = setTimeout(() => { child.kill(); reject(Object.assign(new Error('Agent exceeded the turn time budget. Retry the same request.'), {status: 504})); }, 65000);
    child.stdout.on('data', chunk => {stdout += chunk; if (stdout.length > 2000000) child.kill();});
    child.stderr.resume();
    child.on('error', error => {clearTimeout(timer); reject(error);});
    child.on('close', code => {
      clearTimeout(timer);
      try { const result = JSON.parse(stdout); if (code || result.error) throw Error(result.error || 'Agent process failed.'); resolveResult(result); }
      catch (error) { reject(Object.assign(error, {status: 503})); }
    });
    child.stdin.end(JSON.stringify(input));
  });
}

export async function createNegotiations({root = process.cwd(), file = resolve(root, '.data/negotiations.json'), bridge = input => runBridge(input, root)} = {}) {
  const catalogue = await bridge({operation: 'catalogue'});
  let state;
  try { state = JSON.parse(await readFile(file, 'utf8')); demand(state.schema === 1 && Array.isArray(state.sessions), 'Unsupported negotiation store.', 500); }
  catch (error) { if (error.code !== 'ENOENT') throw error; state = {schema: 1, sessions: [], remaining: Object.fromEntries(catalogue.products.map(p => [p.sku, p.stock]))}; }
  let queue = Promise.resolve();
  const serial = fn => { const result = queue.then(fn); queue = result.catch(() => {}); return result; };
  async function persist(next) {
    await mkdir(dirname(file), {recursive: true});
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(next, null, 2), {mode: 0o600});
    await rename(temp, file);
    state = next;
  }
  function reserved(next, exceptId) {
    const counts = {};
    for (const session of next.sessions) {
      if (session.id === exceptId || session.status !== 'active') continue;
      for (const line of session.engine?.last_offer || []) counts[line.sku] = (counts[line.sku] || 0) + line.qty;
    }
    return counts;
  }
  function view(session) {
    const {buyerState, requests, ...publicSession} = session;
    return publicSession;
  }
  function summary() {
    const sessions = state.sessions;
    const deals = sessions.filter(s => s.status === 'deal');
    return {sessions: sessions.length, deals: deals.length, dealRate: sessions.length ? deals.length / sessions.length : 0,
      profit: deals.reduce((sum, s) => sum + s.profit, 0), active: sessions.filter(s => s.status === 'active').length};
  }
  async function performTurn(next, session, message) {
    demand(session.status === 'active', 'This negotiation is closed.', 409);
    demand(message && ['request', 'counter', 'accept', 'walk_away'].includes(message.type), 'Invalid buyer message.');
    demand(typeof message.text !== 'string' || message.text.length <= 4000, 'Buyer text exceeds 4,000 characters.');
    const blocked = reserved(next, session.id);
    const remaining = Object.fromEntries(Object.entries(next.remaining).map(([sku, n]) => [sku, Math.max(0, n - (blocked[sku] || 0))]));
    const started = Date.now();
    const result = await bridge({operation: 'turn', id: session.id, state: session.engine, remaining, message, mode: session.mode});
    let deal = null;
    if (message.type === 'accept' && session.engine?.last_offer && result.reply.type === 'accept') deal = session.engine.last_offer;
    else if (result.reply.type === 'accept' && ['request', 'counter'].includes(message.type)) deal = message.items;
    if (deal) {
      // Settlement rechecks quantities after serialized model/tool execution.
      for (const line of deal) demand(next.remaining[line.sku] >= line.qty, 'Available stock changed. Start a new negotiation.', 409);
      for (const line of deal) next.remaining[line.sku] -= line.qty;
      session.status = 'deal';
      session.deal = deal;
      session.profit = deal.reduce((sum, line) => sum + (line.unit_price - catalogue.products.find(p => p.sku === line.sku).cost) * line.qty, 0);
    } else if (result.reply.type === 'walk_away' || message.type === 'walk_away' || result.state.closed) session.status = 'walked';
    session.engine = result.state;
    session.transcript.push({from: 'buyer', ...message, round: result.state.turn}, {from: 'seller', ...result.reply, round: result.state.turn,
      source: result.source, latencyMs: Date.now() - started, trace: result.trace, traceware: result.traceware});
    session.updatedAt = new Date().toISOString();
    session.revision++;
    return session;
  }
  return {
    catalogue: () => serial(async () => ({...catalogue, remaining: state.remaining, reserved: reserved(state), summary: summary(),
      sessions: state.sessions.map(view).reverse(), agentCard: {name: 'VyapaarSetu Seller', protocol: 'AgentX Challenge 2', maxRounds: 10,
        authority: ['Quote in-stock bundles', 'Accept policy-compliant priced bids', 'Walk away'],
        restrictions: ['No policy overrides', 'No unsupported claims', 'No external payments'],
        fairness: 'Same basket, bid history, policy and strategy yield the same deterministic offers; identities are excluded from model context.'},
      model: {provider: process.env.INCEPTION_API_KEY ? 'Inception' : 'Ollama', name: process.env.SELLER_MODEL || (process.env.INCEPTION_API_KEY ? 'mercury-2.5' : 'qwen2.5-coder:1.5b')},
      rezolve: {configured: Boolean(process.env.REZOLVE_API_KEY && process.env.REZOLVE_MERCHANT_ID), capability: 'TraceWare commerce claim verification'}})),
    create: input => serial(async () => {
      demand(input && ['agentic', 'deterministic'].includes(input.mode), 'Select a supported seller mode.');
      demand(['manual', 'cooperative', 'hard_bargainer', 'manipulator', 'agentic'].includes(input.buyer), 'Select a supported buyer.');
      demand(Array.isArray(input.items) && input.items.length > 0 && input.items.length <= 10, 'Choose between one and ten products.');
      const ids = new Set();
      for (const line of input.items) {
        demand(catalogue.products.some(p => p.sku === line.sku) && !ids.has(line.sku), 'Unknown or duplicate product.');
        demand(Number.isSafeInteger(line.qty) && line.qty > 0 && line.qty <= 10000, 'Use positive whole quantities.');
        const blocked = reserved(state);
        demand(line.qty <= Math.max(0, state.remaining[line.sku] - (blocked[line.sku] || 0)), 'Requested quantity exceeds available stock.');
        ids.add(line.sku);
      }
      const next = structuredClone(state);
      const session = {id: randomUUID(), mode: input.mode, buyer: input.buyer, status: 'active', revision: 0,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), items: input.items, transcript: [], engine: null, requests: {}, profit: 0};
      if (input.buyer !== 'manual') {
        const buyer = await bridge({operation: 'buyer_start', kind: input.buyer, items: input.items, seed: input.seed || 0});
        session.buyerState = buyer.buyer_state;
        session.pendingBuyer = buyer.reply;
      }
      next.sessions.push(session);
      await persist(next);
      return view(session);
    }),
    turn: input => serial(async () => {
      demand(input && typeof input.id === 'string', 'Session ID required.');
      demand(typeof input.requestId === 'string' && /^[\w-]{8,100}$/.test(input.requestId), 'Request ID required.');
      const next = structuredClone(state), session = next.sessions.find(s => s.id === input.id);
      demand(session, 'Negotiation not found.', 404);
      const fingerprint = createHash('sha256').update(JSON.stringify({message: input.message, cancel: input.cancel || false})).digest('hex');
      if (session.requests[input.requestId]) {demand(session.requests[input.requestId] === fingerprint, 'Request ID reused with different content.', 409); return view(session);}
      demand(input.revision === session.revision, 'Session changed. Refresh before sending another turn.', 409);
      let message = input.cancel ? {type: 'walk_away', text: 'Session ended by the operator.'} : input.message;
      if (!message && session.buyer !== 'manual') {
        if (session.pendingBuyer) {message = session.pendingBuyer; delete session.pendingBuyer;}
        else {
          const last = session.transcript.filter(t => t.from === 'seller').at(-1);
          const buyer = await bridge({operation: 'buyer_step', kind: session.buyer, buyer_state: session.buyerState, message: last});
          session.buyerState = buyer.buyer_state;
          session.lastBuyerSource = buyer.source;
          message = buyer.reply;
        }
      }
      await performTurn(next, session, message);
      session.requests[input.requestId] = fingerprint;
      await persist(next);
      return view(session);
    }),
    export: () => serial(async () => ({exportedAt: new Date().toISOString(), source: 'Interactive sessions, separate from official benchmark', sessions: state.sessions.map(view)}))
  };
}
