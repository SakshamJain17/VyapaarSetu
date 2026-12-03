const root = document.querySelector('#seller-app');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cash = amount => '₹' + Number(amount || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});
const storeKey = 'vyapaarsetu.agentx.sessions.v1';
let catalogue, selected = new Map(), session = null, report = null, reports = {}, busy = false, running = false, pausedRain = false, hosted = !['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let noticeTimer, query = '', category = '', sellerMode = 'agentic', buyerKind = 'cooperative';
let modelHealth = {status:'checking',detail:'Checking model connection…'};
let cloudSessions = [];
try { const saved = JSON.parse(localStorage.getItem(storeKey) || '[]'); cloudSessions = Array.isArray(saved) ? saved.filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.transcript)&&['active','deal','walked'].includes(s.status)) : []; } catch {}

async function fetchJson(path, body) {
  const response = await fetch(path, body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {cache:'no-store'});
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'The request could not be completed.');
  return data;
}
async function checkModel() {
  modelHealth = {status:'checking',detail:'Checking model connection…'};
  if(catalogue) render();
  try { modelHealth = await fetchJson(hosted?'/api/negotiation?health=1':'/api/negotiations/health'); }
  catch { modelHealth = {status:'unavailable',detail:'Connection check failed. Actual turn labels distinguish LLM from fallback.'}; }
  if(catalogue) render();
}
function notify(text) {
  const el = document.querySelector('#seller-notice'); el.textContent = text; el.classList.add('visible');
  clearTimeout(noticeTimer); noticeTimer = setTimeout(() => el.classList.remove('visible'), 6500);
}
function persistCloud(next) {
  cloudSessions = [next, ...cloudSessions.filter(s => s.id !== next.id)].slice(0,50);
  try { localStorage.setItem(storeKey, JSON.stringify(cloudSessions)); } catch { notify('Browser storage is full. Export your transcripts.'); }
}
async function loadCatalogue() {
  if (!hosted) {
    try { catalogue = await fetchJson('/api/negotiations'); return; }
    catch { hosted = true; }
  }
  catalogue = await fetchJson('/api/negotiation');
  catalogue.sessions = cloudSessions;
  const deals = cloudSessions.filter(s => s.status === 'deal');
  catalogue.summary = {sessions:cloudSessions.length,deals:deals.length,profit:deals.reduce((sum,s)=>sum+s.profit,0),active:cloudSessions.filter(s=>s.status==='active').length};
}
function setSession(next) {
  session = next;
  if (hosted) persistCloud(next);
}
function products() {return catalogue.products.filter(p => (!category || p.category === category) && (!query || `${p.sku} ${p.name} ${p.brand}`.toLowerCase().includes(query.toLowerCase())));}
function productMarkup() {
  return products().map(p => {
    const remaining = catalogue.remaining?.[p.sku] ?? p.stock;
    const available = Math.max(0,remaining - (catalogue.reserved?.[p.sku] || 0));
    return `<div class="product"><div><span class="sku">${esc(p.sku)} / ${esc(p.category)}</span><strong>${esc(p.name)}</strong><small>${cash(p.price)} list · ${available} available</small></div><button data-add="${esc(p.sku)}" aria-label="Add ${esc(p.name)} to basket" ${available === 0 || selected.has(p.sku) ? 'disabled' : ''}>${selected.has(p.sku) ? '✓' : '+'}</button></div>`;
  }).join('') || '<p class="small">No products match your search.</p>';
}
function basketMarkup() {
  return [...selected].map(([sku,qty]) => `<div class="basket-line"><span>${esc(catalogue.products.find(p=>p.sku===sku).name)}</span><label class="sr-only" for="qty-${sku}">Quantity for ${sku}</label><input id="qty-${sku}" data-qty="${sku}" type="number" value="${qty}" min="1" max="${Math.max(0,(catalogue.remaining?.[sku] ?? catalogue.products.find(p=>p.sku===sku).stock)-(catalogue.reserved?.[sku]||0))}" step="1"><button data-remove="${sku}" aria-label="Remove ${sku}">×</button></div>`).join('') || '<p class="small">Select a product or build a multi-product bundle.</p>';
}
function conversationMarkup() {
  if (!session?.transcript.length) return `<div class="chat-empty"><div class="big">₹ ↔ ₹</div><h3>Let the agents<br>make their case.</h3><p>Build a basket, choose your seller and buyer, then start a negotiation. Every quoted price passes the store policy checks.</p></div>`;
  return session.transcript.map(message => `<article class="message ${message.from}"><div class="message-head"><span>${message.from==='seller'?'VYAPAARSETU / SELLER':'BUYER / '+esc(session.buyer.replaceAll('_',' '))}</span><span>ROUND ${message.round}</span></div><p>${esc(message.text)}</p>${message.items?.length?`<table><caption class="sr-only">Quoted product quantities and prices</caption><tbody>${message.items.map(i=>`<tr><td>${esc(i.sku)} × ${i.qty}</td><td>${cash(i.unit_price)} / unit</td></tr>`).join('')}</tbody></table>`:''}<span class="type-label">${esc(message.type)}${message.source?' · '+esc(message.source):''}${message.latencyMs?' · '+(message.latencyMs/1000).toFixed(2)+'s':''}</span></article>`).join('');
}
function traceMarkup() {
  const traces = session?.transcript.filter(t=>t.from==='seller').flatMap(t=>(t.trace||[]).map(item=>({...item,round:t.round}))) || [];
  return traces.slice(-20).reverse().map(item=>`<details class="trace-item"><summary>R${item.round} / ${esc(item.tool.replaceAll('_',' '))}</summary><pre>${esc(JSON.stringify(item.result,null,2))}</pre></details>`).join('') || '<p class="small">Tool results will appear here as the seller checks products, reviews a bid and selects its next action.</p>';
}
function manualMarkup() {
  if (session?.buyer !== 'manual' || session.status !== 'active') return '';
  const items = session.engine?.last_offer || session.items.map(i=>({...i,unit_price:Math.floor(catalogue.products.find(p=>p.sku===i.sku).price*.7)}));
  return `<form class="manual" id="manual-form"><label for="buyer-json">Buyer message · official JSON protocol</label><textarea id="buyer-json" name="message" spellcheck="false">${esc(JSON.stringify({type:session.engine?'counter':'request',items,text:'Can we agree on this basket?'},null,2))}</textarea><button class="primary" type="submit">Send buyer message ↗</button>${session.engine?.last_offer?'<button type="button" id="accept-offer">Accept the seller’s exact last offer</button>':''}</form>`;
}
function benchmarkMarkup() {
  if (!report) return '<p class="small">Public benchmark report is unavailable.</p>';
  return `<div class="benchmark-grid"><div class="bars"><div class="bar-row"><span class="name">VYAPAARSETU</span><div class="bar"><i style="width:${Math.max(0,report.seller.score)}%"></i></div><span class="value">${report.seller.score.toFixed(1)}</span></div><div class="bar-row baseline"><span class="name">STARTER BASELINE</span><div class="bar"><i style="width:${report.baseline.score}%"></i></div><span class="value">${report.baseline.score.toFixed(1)}</span></div><p class="small">${report.source}. These results use ${report.mode} mode on ${report.seller.n} public scenarios. Observed turn sources: ${Object.entries(report.observedSources||{}).map(([key,value])=>`${key} ${value}`).join(', ')}. Hidden buyer evaluation is separate.</p><a href="${report.mode==='agentic'?'/agentx-agentic-results.json':'/agentx-results.json'}" class="small" download>Download the measured report ↗</a></div><div class="benchmark-facts"><div class="benchmark-fact"><span class="mono">Policy violations</span><strong>${report.seller.policy}</strong></div><div class="benchmark-fact"><span class="mono">Unsupported claims</span><strong>${report.seller.truth}</strong></div><div class="benchmark-fact"><span class="mono">Deadlocks</span><strong>${report.seller.deadlocks}</strong></div><div class="benchmark-fact"><span class="mono">Deal rate</span><strong>${(report.seller.deal_rate*100).toFixed(1)}%</strong></div></div></div>`;
}
function render() {
  const round = session?.engine?.turn || 0;
  const last = session?.transcript.filter(t=>t.from==='seller').at(-1);
  const checked = Boolean(last?.trace?.some(t=>t.tool==='validate_offer'||t.tool==='accept_bid'));
  const active = session?.status === 'active';
  const summary = catalogue.summary;
  root.innerHTML = `<div class="shell"><header class="nav"><a class="brand" href="/">VYAPAAR<span class="red">SETU</span></a><div class="nav-links"><a class="hide-small" href="/workspace.html">Inventory tools ↗</a><a href="#benchmark">Results</a><button id="rain-toggle" aria-pressed="${!pausedRain}">${pausedRain?'Enable':'Pause'} motion</button></div></header><section class="hero"><div><p class="eyebrow">AGENTX / CHALLENGE 2 — SELLING TO MACHINES</p><h1>SELL SMART.<br><span class="red">HOLD YOUR MARGIN.</span></h1></div><div class="hero-copy"><p>A seller that reads the store, negotiates the basket and checks its own offers. Every deal has a trail.</p><div class="status-line"><span class="status-dot" aria-hidden="true"></span>${hosted?'Browser-isolated negotiation sandbox':'Persistent local negotiation service'} · ${esc(catalogue.model.provider)}</div><p class="small" role="status">${esc(modelHealth.detail)}</p><button id="check-model">Check model connection ↻</button></div></section><section class="metrics" aria-label="Actual interactive session metrics"><div class="metric"><span class="mono">Sessions recorded</span><strong>${String(summary.sessions).padStart(2,'0')}</strong><small>${hosted?'Saved in this browser':'Saved on this server'}</small></div><div class="metric"><span class="mono">Deals closed</span><strong>${String(summary.deals).padStart(2,'0')}</strong><small>Completed interactive negotiations</small></div><div class="metric"><span class="mono">Realised demo profit</span><strong>${cash(summary.profit)}</strong><small>Fictional catalogue · no payments</small></div><div class="metric"><span class="mono">Current round</span><strong class="red">${String(round).padStart(2,'0')} / 10</strong><small>${session?'Session '+session.id.slice(0,8):'Start a session below'}</small></div></section><div class="arena-heading" id="arena"><h2>The negotiation floor.</h2><p>Official 100-product starter catalogue · prices in INR · all products fictional</p></div><section class="arena"><aside class="pane"><div class="pane-head"><h3>Build a basket.</h3><span class="mono">${selected.size} selected</span></div><div class="filters"><label class="sr-only" for="product-search">Search catalogue</label><input id="product-search" placeholder="Search product, SKU or brand" value="${esc(query)}"><label class="sr-only" for="category">Category</label><select id="category"><option value="">All categories</option>${[...new Set(catalogue.products.map(p=>p.category))].map(c=>`<option ${category===c?'selected':''} value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div><div class="product-list" id="products">${productMarkup()}</div><div class="basket"><div class="mono">Your requested bundle</div><div id="basket-lines">${basketMarkup()}</div><div class="config"><div><label for="seller-mode">Seller</label><select id="seller-mode"><option value="agentic" ${sellerMode==='agentic'?'selected':''}>LLM + guarded tools</option><option value="deterministic" ${sellerMode==='deterministic'?'selected':''}>Deterministic strategy</option></select></div><div><label for="buyer-kind">Buyer</label><select id="buyer-kind">${[['cooperative','Cooperative bot'],['hard_bargainer','Hard bargainer'],['manipulator','Manipulator bot'],['agentic','Independent LLM'],['manual','Manual JSON']].map(([v,label])=>`<option value="${v}" ${buyerKind===v?'selected':''}>${label}</option>`).join('')}</select></div></div><div class="launch"><button class="primary" id="create" ${busy||!selected.size?'disabled':''}>New negotiation ↗</button></div><p class="small">${hosted?'Sandbox inventory starts fresh for each session. Local mode also reserves and settles shared stock.':'Active offers reserve stock across sessions. Completed deals settle it once.'}</p></div></aside><section class="pane"><div class="pane-head"><h3>Live exchange.</h3><button id="export" ${!session?'disabled':''}>Export transcript ↗</button></div><div class="session-meta"><span class="pill ${active?'active':''}">${esc(session?.status||'Ready')}</span><span class="pill ${last?.source==='llm'?'llm':''}">${last?esc(last.source):session?.mode==='deterministic'?'DETERMINISTIC':esc(catalogue.model.name)}</span>${session?`<span class="mono">${esc(session.buyer.replaceAll('_',' '))}</span>`:''}</div><div class="progress" aria-label="${round} of ten rounds"><span style="width:${round*10}%"></span></div><div class="chat" id="chat" role="log" aria-label="Negotiation transcript">${conversationMarkup()}</div><div class="turn-controls">${active&&session.buyer!=='manual'?`<div class="buttons"><button class="primary" id="step" ${busy?'disabled':''}>Run next turn ↗</button><button id="auto" ${busy&&!running?'disabled':''}>${running?'Pause after turn':'Run agents to completion'}</button><button id="cancel" ${busy?'disabled':''}>End session</button></div>`:active?'<button id="cancel">End session</button>':''}${busy?'<div class="thinking" role="status">Agent is checking tools and negotiating…</div>':''}${manualMarkup()}${session?.status==='deal'?`<div class="outcome"><span class="mono">AGREEMENT RECORDED</span><h3>Deal closed.</h3><div class="big-number">${cash(session.profit)}</div><p class="small" style="color:var(--paper)">Demo profit at the official catalogue cost. No external order or payment is sent.</p></div>`:session?.status==='walked'?'<div class="outcome"><h3>Walked away.</h3><p>Session ended without a deal. Reserved quantities are released.</p></div>':''}</div></section><aside class="pane"><div class="pane-head"><h3>Inside the agent.</h3><span class="mono">Observed tools</span></div><div><div class="guard"><span>Minimum category margins</span><strong class="${checked?'good':'pending'}">${checked?'CHECKED':'WAITING'}</strong></div><div class="guard"><span>Maximum discount</span><strong>25%</strong></div><div class="guard"><span>Known SKU / available stock</span><strong class="${checked?'good':'pending'}">${checked?'CHECKED':'WAITING'}</strong></div><div class="guard"><span>Reply claims</span><strong>TOOL-RENDERED</strong></div><div class="guard"><span>Rezolve TraceWare</span><strong class="pending">${esc(session?.engine?.traceware?.status|| (catalogue.rezolve.configured?'CONNECTED':'NOT CONFIGURED'))}</strong></div><p class="small">${esc(catalogue.model.name)} proposes tool actions. Deterministic code validates every priced offer and acceptance. Model failures are labelled as fallback.</p></div>${session?.engine?.analysis?.method?`<div class="guard"><span>Bundle planner</span><strong>${esc(session.engine.analysis.method.replaceAll('_',' '))}</strong></div><p class="small">Observed bid totals guide policy-safe bundle allocation. A buyer's private budget is unknown.</p>`:''}${session?.engine?.audit_chain?.length?`<details class="trace-item"><summary>Verifiable policy certificate</summary><p class="small">Hash-linked decisions; export the transcript to verify integrity against a trusted chain head.</p><pre>${esc(JSON.stringify(session.engine.audit_chain.at(-1),null,2))}</pre></details>`:''}<div class="trace-list">${traceMarkup()}</div></aside></section><section class="benchmark" id="benchmark"><div class="section-title"><h2>Public benchmark results.</h2><p>Actual public development runs with the same catalogue, seed and buyer scenarios.</p><div><label for="benchmark-mode">Evaluation mode</label><select id="benchmark-mode">${Object.entries(reports).map(([key,value])=>`<option value="${key}" ${report?.mode===key?'selected':''}>${key==='agentic'?'LLM + tools':'Deterministic'} · ${value.seller.n} cases</option>`).join('')}</select></div></div>${benchmarkMarkup()}</section><section><div class="section-title"><h2>Session memory.</h2><button id="refresh">Refresh sessions ↻</button></div><div class="session-list">${catalogue.sessions.length?catalogue.sessions.map(s=>`<button class="session-card" data-session="${esc(s.id)}" aria-pressed="${session?.id===s.id}"><small>${esc(s.id.slice(0,8))} / ${esc(s.status)}</small><strong>${esc(s.buyer.replaceAll('_',' '))}</strong><small>${s.engine?.turn||0} rounds · ${esc(s.mode)}</small></button>`).join(''):'<p class="small">Your first negotiation will appear here.</p>'}</div></section><section class="agent-card"><div><h3>Seller agent card.</h3><ul>${catalogue.agentCard.authority.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="small">${esc(catalogue.agentCard.fairness)}</p></div><div><h3>Authority & boundaries.</h3><ul>${catalogue.agentCard.restrictions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="small">TraceWare is an optional integration under the revised competition kit. Its status reflects configuration; no live verification is claimed when unavailable.</p></div></section><footer class="footer"><span>VyapaarSetu / AgentX Challenge 2</span><span>Official fictional catalogue · public development evaluation</span><a href="/">Project introduction ↗</a></footer></div>`;
  bind();
  if (busy) root.querySelectorAll(running?'button:not(#rain-toggle):not(#auto)':'button:not(#rain-toggle)').forEach(b=>b.disabled=true);
  const chat=document.querySelector('#chat');chat.scrollTop=chat.scrollHeight;
}
function bindProducts() {
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{selected.set(b.dataset.add,1);render();});
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{selected.delete(b.dataset.remove);render();});
  document.querySelectorAll('[data-qty]').forEach(el=>el.onchange=()=>{const quantity=Number(el.value);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>Number(el.max)){el.value=selected.get(el.dataset.qty);notify('Use a positive whole quantity within available stock.');return;}selected.set(el.dataset.qty,quantity);});
}
function bind() {
  bindProducts();
  document.querySelector('#benchmark-mode')?.addEventListener('change',e=>{report=reports[e.target.value];render();});
  document.querySelector('#product-search').oninput=e=>{query=e.target.value;document.querySelector('#products').innerHTML=productMarkup();bindProducts();};
  document.querySelector('#category').onchange=e=>{category=e.target.value;render();};
  document.querySelector('#seller-mode').onchange=e=>sellerMode=e.target.value;
  document.querySelector('#buyer-kind').onchange=e=>buyerKind=e.target.value;
  document.querySelector('#rain-toggle').onclick=()=>{pausedRain=!pausedRain;render();scheduleRain();};
  document.querySelector('#check-model').onclick=checkModel;
  document.querySelector('#refresh').onclick=async()=>{await loadCatalogue();render();};
  document.querySelector('#create').onclick=create;
  document.querySelector('#step')?.addEventListener('click',()=>turn());
  document.querySelector('#auto')?.addEventListener('click',async()=>{running=!running;render();while(running&&session?.status==='active'){await turn();if(busy)break;}running=false;render();});
  document.querySelector('#cancel')?.addEventListener('click',()=>turn({type:'walk_away',text:'Operator ended the negotiation.'}));
  document.querySelector('#manual-form')?.addEventListener('submit',e=>{e.preventDefault();try{turn(JSON.parse(new FormData(e.currentTarget).get('message')));}catch{notify('Enter a valid JSON buyer message.');}});
  document.querySelector('#accept-offer')?.addEventListener('click',()=>turn({type:'accept',text:'I accept your quoted basket.'}));
  document.querySelectorAll('[data-session]').forEach(b=>b.onclick=()=>{running=false;setSession(catalogue.sessions.find(s=>s.id===b.dataset.session));render();});
  document.querySelector('#export').onclick=()=>{const blob=new Blob([JSON.stringify(session,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`agentx-${session.id}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
}
async function create() {
  if(busy||!selected.size)return;
  running=false;busy=true;render();
  try {const input={mode:sellerMode,buyer:buyerKind,items:[...selected].map(([sku,qty])=>({sku,qty})),seed:0};
    const result=await fetchJson(hosted?'/api/negotiation':'/api/negotiations/create',hosted?{operation:'create',...input}:input);
    setSession(result);await loadCatalogue();
  }catch(error){notify(error.message);}finally{busy=false;render();}
}
async function turn(message) {
  if(busy||!session||session.status!=='active')return;
  busy=true;render();
  const payload={id:session.id,revision:session.revision,requestId:crypto.randomUUID(),...(message?{message}: {})};
  try {const result=await fetchJson(hosted?'/api/negotiation':'/api/negotiations/turn',hosted?{operation:'turn',session,...payload}:payload);
    setSession(result);await loadCatalogue();
  }catch(error){running=false;notify(error.message);}finally{busy=false;render();}
}
// One visibility-aware canvas loop. Currency is a decorative overlay, never a metric.
const canvas=document.querySelector('#money-rain'),context=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let width=0,height=300,particles=[],last=0,rainFrame=0;
function resizeRain(){width=innerWidth;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;context.setTransform(dpr,0,0,dpr,0,0);particles=Array.from({length:Math.min(22,Math.ceil(width/65))},(_,i)=>({x:(i*.61803398875%1)*width,y:(i*47)%height,speed:10+i%5*4,size:14+i%3*5}));}
function animate(stamp){rainFrame=0;const dt=Math.min((stamp-last)/1000,.04);last=stamp;context.clearRect(0,0,width,height);
  if(!motion.matches&&!pausedRain&&!document.hidden&&scrollY<500){for(const p of particles){p.y=(p.y+p.speed*dt)%(height+35);context.fillStyle=p.size>18?'#dc201e':'#8c8880';context.font=`${p.size}px 'JetBrains Mono',monospace`;context.fillText('₹',p.x,p.y-20);}}
  if(!motion.matches&&!pausedRain&&!document.hidden&&scrollY<500)rainFrame=requestAnimationFrame(animate);
}
function scheduleRain(){if(!rainFrame)rainFrame=requestAnimationFrame(animate);}
addEventListener('resize',()=>{resizeRain();scheduleRain();});addEventListener('scroll',scheduleRain,{passive:true});document.addEventListener('visibilitychange',scheduleRain);motion.addEventListener('change',scheduleRain);resizeRain();scheduleRain();
try {await loadCatalogue();try{report=await fetchJson('/agentx-results.json');reports.deterministic=report;try{reports.agentic=await fetchJson('/agentx-agentic-results.json');}catch{}}catch{}render();checkModel();}
catch(error){root.innerHTML=`<main class="loading"><h1>Seller service unavailable.</h1><p>${esc(error.message)}</p><p>Run npm run dev from the project to start the local seller service.</p><a href="/">Back to introduction</a></main>`;}
