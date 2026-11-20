import {randomUUID} from 'node:crypto';
import {parseCsv} from '../app/document.js';
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export const addDays = (day,n) => new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const daysBetween = (a,b) => Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
export function check(ok,message,status=400){if(!ok){const e=new Error(message);e.status=status;throw e}}
export function integer(value,label,min=0,max=100000000){check(Number.isSafeInteger(value)&&value>=min&&value<=max,`${label} must be a whole number between ${min} and ${max}.`);return value}
export function date(value,label='Expiry date'){check(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value,`${label} must be a valid YYYY-MM-DD date.`);return value}
export function log(state,type,message,details={}){state.events.unshift({id:randomUUID(),at:new Date().toISOString(),type,message,details});state.events=state.events.slice(0,500)}
export function createSeed(day=today()){
 const items=[
 ['atta','Aashirvaad atta 5 kg','atta|aata|आटा','Staples','Sharma Distributors',24500,8,5,6,2,60],
 ['salt','Tata salt 1 kg','salt|namak|नमक','Staples','Sharma Distributors',2200,36,4,12,2,120],
 ['milk','UHT milk 1 L','milk|doodh|दूध','Dairy','Metro Foods',5600,9,5,6,1,45],
 ['butter','Amul butter 500 g','butter|makhan|मक्खन','Dairy','Metro Foods',25800,14,2,6,2,30],
 ['biscuits','Glucose biscuits 100 g','biscuits|biscuit|बिस्कुट','Snacks','Metro Foods',800,96,2,24,2,6],
 ['chips','Potato chips 50 g','chips|चिप्स','Snacks','Metro Foods',1600,48,0,12,2,90],
 ['dal','Toor dal 1 kg','dal|daal|दाल','Staples','Sharma Distributors',12500,6,3,5,2,90],
 ['oil','Sunflower oil 1 L','oil|tel|तेल','Staples','Sharma Distributors',13500,10,2,6,2,120]];
 const products=items.map(([id,name,aliases,category,supplier,costPaise,stock,dailyDemand,pack,leadDays,shelf])=>({id,name,aliases:aliases.split('|'),category,supplier,costPaise,dailyDemand,pack,leadDays,demandSource:'Illustrative daily demand; replace with observed shop records',batches:[{id:randomUUID(),quantity:stock,expiry:addDays(day,shelf)}]}));
 // An expired batch is quarantined from recommendations and sales.
 products.find(p=>p.id==='biscuits').batches.push({id:randomUUID(),quantity:12,expiry:addDays(day,-1)});
 return {schemaVersion:1,revision:0,shop:'Gupta General Store',sampleData:true,budgetPaise:500000,products,orders:[],events:[],dismissed:{},lastScan:null,requests:[]};
}
export const usableStock=(p,day=today())=>p.batches.filter(b=>b.expiry>day).reduce((n,b)=>n+b.quantity,0);
export const committed=(s)=>s.orders.filter(o=>['approved','received'].includes(o.status)).reduce((n,o)=>n+o.totalPaise,0);
export const pending=(s,id)=>s.orders.filter(o=>o.status==='approved').flatMap(o=>o.lines).filter(l=>l.productId===id).reduce((n,l)=>n+l.quantity,0);
export function analyse(state,day=today()){
 const alerts=[];const candidates=[];
 for(const p of state.products){
  const stock=usableStock(p,day),onOrder=pending(state,p.id),cover=p.dailyDemand>0?stock/p.dailyDemand:null;
  const expired=p.batches.filter(b=>b.expiry<=day).reduce((n,b)=>n+b.quantity,0);
  const soon=p.batches.filter(b=>b.expiry>day&&daysBetween(day,b.expiry)<=7).reduce((n,b)=>n+b.quantity,0);
  if(expired)alerts.push({productId:p.id,kind:'expired',severity:'high',title:`${p.name}: ${expired} expired units`,detail:'Quarantined from sellable stock. Inspect and record a disposal; do not sell.'});
  if(soon)alerts.push({productId:p.id,kind:'expiry',severity:'medium',title:`${p.name}: ${soon} units expire within 7 days`,detail:'Use first-expiry-first-out. Check labels and supplier return options.'});
  if(stock>0&&(p.dailyDemand===0||cover>30))alerts.push({productId:p.id,kind:'slow',severity:'medium',title:`${p.name}: cash tied up in slow stock`,detail:p.dailyDemand===0?'Recorded daily demand is zero. Verify whether sales history is missing before buying more.':`${cover.toFixed(1)} days of cover at the recorded demand rate. Review before reordering.`});
  if(p.dailyDemand>0&&stock+onOrder<p.dailyDemand*(p.leadDays+2)){
   const quantity=Math.max(p.pack,Math.ceil((p.dailyDemand*(p.leadDays+7)-stock-onOrder)/p.pack)*p.pack);
   alerts.push({productId:p.id,kind:'shortage',severity:'high',title:`${p.name}: ${stock===0?'out of stock':cover.toFixed(1)+' days of cover'}`,detail:`${stock} sellable units, ${onOrder} on approved orders. ${p.dailyDemand}/day demand; ${p.leadDays}-day lead time.`});
   if(state.dismissed[p.id]!==day)candidates.push({productId:p.id,name:p.name,supplier:p.supplier,quantity,costPaise:p.costPaise,pack:p.pack,cover:cover||0,reason:`Target ${p.leadDays+7} days, less ${stock} available and ${onOrder} on order; rounded to ${p.pack}-unit packs.`});
  }
 }
 return {alerts,candidates:candidates.sort((a,b)=>a.cover-b.cover||a.productId.localeCompare(b.productId))};
}
export function monitor(state,day=today()){
 const {candidates,alerts}=analyse(state,day);let remaining=state.budgetPaise-committed(state);const lines=[];
 for(const c of candidates){const affordable=Math.floor(remaining/(c.pack*c.costPaise))*c.pack;const quantity=Math.min(c.quantity,affordable);if(quantity>0){lines.push({...c,quantity,totalPaise:quantity*c.costPaise,limited:quantity<c.quantity});remaining-=quantity*c.costPaise}}
 const groups=new Map();for(const line of lines){if(!groups.has(line.supplier))groups.set(line.supplier,[]);groups.get(line.supplier).push(line)}
 const oldDrafts=state.orders.filter(o=>o.status==='draft');const drafts=[];
 for(const [supplier,group]of groups){const signature=JSON.stringify(group);const old=oldDrafts.find(o=>o.supplier===supplier&&JSON.stringify(o.lines)===signature);drafts.push(old||{id:randomUUID(),status:'draft',supplier,lines:group,totalPaise:group.reduce((n,l)=>n+l.totalPaise,0),createdAt:new Date().toISOString()})}
 const changed=JSON.stringify(oldDrafts)!==JSON.stringify(drafts);
 state.orders=[...drafts,...state.orders.filter(o=>o.status!=='draft')];
 state.lastScan={at:new Date().toISOString(),day,alerts:alerts.length,drafts:drafts.length,unfundedProducts:candidates.filter(c=>!lines.some(l=>l.productId===c.productId)).map(c=>c.productId)};
 if(changed)log(state,'plan','Stock monitor updated purchase drafts. Owner approval required.',{drafts:drafts.length});
 return state;
}
export function snapshot(state,day=today()){
 return {...state,requests:undefined,alerts:analyse(state,day).alerts,remainingPaise:state.budgetPaise-committed(state),products:state.products.map(p=>({...p,available:usableStock(p,day),onOrder:pending(state,p.id),cover:p.dailyDemand>0?usableStock(p,day)/p.dailyDemand:null})),monitor:{mode:'deterministic',intervalSeconds:60,requiresOwnerApproval:true}};
}
export function apply(state,action,day=today()){
 check(action&&typeof action==='object','Action is required.');
 switch(action.type){
 case 'scan':log(state,'scan','Owner requested a fresh stock scan.');break;
 case 'budget':integer(action.amountPaise,'Budget',0,100000000);check(action.amountPaise>=committed(state),'Budget cannot be lower than approved and received purchases.');state.budgetPaise=action.amountPaise;log(state,'budget','Purchase budget updated.',{amountPaise:action.amountPaise});break;
 case 'sale':{
  const p=state.products.find(p=>p.id===action.productId);check(p,'Product not found.',404);integer(action.quantity,'Sale quantity',1,1000000);check(usableStock(p,day)>=action.quantity,'Not enough sellable stock. Expired batches cannot be sold.');let left=action.quantity;
  for(const batch of [...p.batches].sort((a,b)=>a.expiry.localeCompare(b.expiry))){if(batch.expiry<=day)continue;const n=Math.min(left,batch.quantity);batch.quantity-=n;left-=n;if(!left)break}
  delete state.dismissed[p.id];log(state,'sale',`${action.quantity} units sold: ${p.name}`,{productId:p.id,quantity:action.quantity});break;
 }
 case 'demand':{const p=state.products.find(p=>p.id===action.productId);check(p,'Product not found.',404);integer(action.dailyDemand,'Daily demand',0,10000);p.dailyDemand=action.dailyDemand;p.demandSource='Owner-entered daily demand estimate';delete state.dismissed[p.id];log(state,'demand',`Daily demand updated: ${p.name}`,{dailyDemand:p.dailyDemand});break;}
 case 'dispose':{const p=state.products.find(p=>p.id===action.productId);check(p,'Product not found.',404);const expired=p.batches.filter(b=>b.expiry<=day).reduce((n,b)=>n+b.quantity,0);check(expired>0,'No expired stock to dispose.');p.batches=p.batches.filter(b=>b.expiry>day);log(state,'disposal',`${expired} expired units removed: ${p.name}`,{quantity:expired,productId:p.id});break;}
 case 'approve':case 'cancel':case 'receive':{
  const o=state.orders.find(o=>o.id===action.orderId);check(o,'Order no longer exists. Refresh the purchase plan.',409);
  if(action.type==='approve'){check(o.status==='draft','Only draft orders can be approved.',409);check(o.totalPaise<=state.budgetPaise-committed(state),'Order exceeds remaining budget.',409);o.status='approved';o.approvedAt=new Date().toISOString();log(state,'approval',`Owner approved purchase from ${o.supplier}.`,{orderId:o.id,totalPaise:o.totalPaise});}
  if(action.type==='cancel'){check(['draft','approved'].includes(o.status),'This order cannot be cancelled.',409);for(const l of o.lines)state.dismissed[l.productId]=day;o.status='cancelled';log(state,'cancel',`Owner cancelled purchase from ${o.supplier}.`,{orderId:o.id});}
  if(action.type==='receive'){check(o.status==='approved','Only approved orders can be received.',409);date(action.expiryDate);check(action.expiryDate>day,'Received stock must expire after today.');for(const l of o.lines){const p=state.products.find(p=>p.id===l.productId);check(p,'Order product is missing.',409);p.batches.push({id:randomUUID(),quantity:l.quantity,expiry:action.expiryDate,orderId:o.id})}o.status='received';o.receivedAt=new Date().toISOString();log(state,'receipt',`Stock received from ${o.supplier}.`,{orderId:o.id,expiryDate:action.expiryDate});}
  break;
 }
 case 'import':{
  check(typeof action.csv==='string','CSV text is required.');const products=importInventory(action.csv);
  check(!state.orders.some(o=>o.status==='approved'),'Receive or cancel approved orders before replacing inventory.',409);
  state.products=products;state.sampleData=false;state.orders=state.orders.filter(o=>o.status!=='draft');state.dismissed={};log(state,'import',`Owner replaced inventory with ${products.length} imported products.`);break;
 }
 default:check(false,'Unsupported action.');
 }
 monitor(state,day);return state;
}
export function importInventory(csv){
 const rows=parseCsv(csv);check(rows.length>=2&&rows.length<=501,'Import between 1 and 500 products.');
 const required=['id','name','supplier','cost','stock','daily_demand','pack','lead_days','expiry'];const header=rows[0].map(h=>h.trim().toLowerCase());check(new Set(header).size===header.length,'Duplicate CSV columns.');check(required.every(h=>header.includes(h)),`Required columns: ${required.join(', ')}.`);
 const seen=new Set();return rows.slice(1).map((row,i)=>{
  check(row.length===header.length,`Row ${i+2}: unexpected number of columns.`);const r=Object.fromEntries(header.map((h,n)=>[h,row[n].trim()]));
  check(/^[a-zA-Z0-9_-]{1,50}$/.test(r.id)&&!seen.has(r.id),`Row ${i+2}: product ID must be unique and contain letters, digits, _ or -.`);seen.add(r.id);
  check(r.name.length>0&&r.name.length<=120&&r.supplier.length>0&&r.supplier.length<=120,`Row ${i+2}: name and supplier are required (up to 120 characters).`);
  check(/^\d+(?:\.\d{1,2})?$/.test(r.cost),`Row ${i+2}: cost must be rupees with up to two decimal places.`);const [whole,fraction='']=r.cost.split('.');const costPaise=integer(Number(whole)*100+Number(fraction.padEnd(2,'0')),'Cost',1,10000000);
  for(const key of ['stock','daily_demand','pack','lead_days'])check(/^\d+$/.test(r[key]),`Row ${i+2}: ${key} must be a whole number.`);
  return {id:r.id,name:r.name,aliases:(r.aliases||'').split('|').filter(Boolean),category:r.category||'General',supplier:r.supplier,costPaise,dailyDemand:integer(Number(r.daily_demand),'Daily demand',0,10000),pack:integer(Number(r.pack),'Pack',1,10000),leadDays:integer(Number(r.lead_days),'Lead days',0,60),demandSource:'Owner-imported daily demand estimate',batches:[{id:randomUUID(),quantity:integer(Number(r.stock),'Stock',0,1000000),expiry:date(r.expiry)}]};
 });
}
export function answer(state,question,day=today()){
 check(typeof question==='string'&&question.trim()&&question.length<=500,'Ask a question under 500 characters.');const q=question.toLowerCase();const view=snapshot(state,day);
 if(/budget|cash|paisa|पैस|बजट/.test(q))return `Purchase budget ₹${(state.budgetPaise/100).toFixed(2)}. Approved and received purchases ₹${(committed(state)/100).toFixed(2)}. Remaining ₹${(view.remainingPaise/100).toFixed(2)}. Drafts do not spend money; every purchase requires your approval.`;
 const tokens=new Set(q.split(/[^\p{L}\p{N}_-]+/u).filter(Boolean));
 const match=state.products.filter(p=>[p.id,p.name,...p.aliases].some(n=>n.includes(' ')?q.includes(n.toLowerCase()):tokens.has(n.toLowerCase())));
 if(match.length)return match.map(p=>{const v=view.products.find(v=>v.id===p.id);return `${p.name}: ${v.available} sellable units, ${v.onOrder} on approved orders, ${v.cover===null?'no demand estimate for cover':v.cover.toFixed(1)+' days of cover'}. Demand: ${p.dailyDemand}/day (${p.demandSource}). ${view.alerts.filter(a=>a.productId===p.id).map(a=>a.detail).join(' ')}`}).join('\n\n');
 if(/expir|dead|slow|खराब|पुरान/.test(q))return view.alerts.filter(a=>['expiry','expired','slow'].includes(a.kind)).map(a=>`${a.title}. ${a.detail}`).join('\n\n')||'No expiry or slow-stock alerts from the current records.';
 if(/stock|order|reorder|samaan|saman|माल|स्टॉक|सामान|खरीद/.test(q))return view.alerts.filter(a=>a.kind==='shortage').map(a=>`${a.title}. ${a.detail}`).join('\n\n')||'No shortage alerts from the current records.';
 return `I monitor stock, expiry and purchase budgets from your records. ${view.alerts.length} alerts and ${state.orders.filter(o=>o.status==='draft').length} purchase drafts need review. Ask about a product, expiry or budget. This is the local calculation assistant; it does not use a language model.`;
}
