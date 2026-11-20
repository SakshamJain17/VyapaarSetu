import {mkdir,readFile,rename,open} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createSeed,monitor,apply,snapshot,check,log} from './inventory.js';
export async function createStore(file){
 let state;try{state=JSON.parse(await readFile(file,'utf8'));check(state.schemaVersion===1&&Array.isArray(state.products)&&Array.isArray(state.orders)&&Array.isArray(state.events)&&Array.isArray(state.requests),'Unsupported or damaged inventory file.',500)}catch(e){if(e.code!=='ENOENT')throw e;state=createSeed();log(state,'start','Illustrative kirana inventory initialized. Replace with your own CSV when ready.');monitor(state)}
 let queue=Promise.resolve();
 async function persist(next){await mkdir(dirname(file),{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp';const handle=await open(tmp,'wx',0o600);try{await handle.writeFile(JSON.stringify(next,null,2));await handle.sync()}finally{await handle.close()}await rename(tmp,file)}
 await persist(state);
 function serial(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result}
 return {
  read:()=>serial(()=>snapshot(structuredClone(state))),
  backup:()=>serial(()=>structuredClone(state)),
  mutate:(action,revision,key)=>serial(async()=>{
   check(typeof key==='string'&&/^[\w-]{8,100}$/.test(key),'A valid request ID is required.');const fingerprint=createHash('sha256').update(JSON.stringify(action)).digest('hex');const old=state.requests.find(r=>r.key===key);
   if(old){check(old.fingerprint===fingerprint,'Request ID was already used for a different action.',409);return snapshot(structuredClone(state))}
   check(Number.isSafeInteger(revision)&&revision===state.revision,'Records changed. Refresh and review before trying again.',409);
   const next=structuredClone(state);apply(next,action);next.revision++;next.requests.push({key,fingerprint});await persist(next);state=next;return snapshot(structuredClone(state));
  }),
  scan:()=>serial(async()=>{const next=structuredClone(state);monitor(next);if(JSON.stringify(next.orders)!==JSON.stringify(state.orders))next.revision++;await persist(next);state=next;return snapshot(structuredClone(state))})
 };
}
