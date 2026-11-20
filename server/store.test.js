import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from './store.js';
import {createApp} from './http.js';
test('persistent transactions reject stale changes and deduplicate retries across restarts',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'vyapaar-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'state.json');let store=await createStore(file);const a=await store.read();const action={type:'sale',productId:'milk',quantity:1};
 const results=await Promise.allSettled([store.mutate(action,a.revision,'request-00001'),store.mutate(action,a.revision,'request-00002')]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const b=await store.read();store=await createStore(file);const retry=await store.mutate(action,a.revision,'request-00001');assert.equal(retry.revision,b.revision);assert.equal(retry.products.find(p=>p.id==='milk').available,8);
 await assert.rejects(store.mutate({...action,quantity:2},b.revision,'request-00001'),/different action/);
});
test('failed validation does not replace persisted inventory',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'vyapaar-'));t.after(()=>rm(dir,{recursive:true,force:true}));const file=join(dir,'state.json');const store=await createStore(file);const before=await store.read();await assert.rejects(store.mutate({type:'sale',productId:'milk',quantity:999},before.revision,'request-failed'),/Not enough/);assert.deepEqual(await store.read(),before);
});
test('HTTP flow scans, approves and receives, blocks foreign origins and hides files',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'vyapaar-http-'));const {server}=await createApp({dataFile:join(dir,'state.json'),intervalMs:0});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true})});const base=`http://127.0.0.1:${server.address().port}`;
 let state=await fetch(base+'/api/state').then(r=>r.json());const order=state.orders[0];
 async function act(action,key){const r=await fetch(base+'/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,requestId:key,expectedRevision:state.revision})});assert.equal(r.status,200);state=await r.json()}
 await act({type:'approve',orderId:order.id},'http-approval');assert.equal(state.orders.find(o=>o.id===order.id).status,'approved');
 await act({type:'receive',orderId:order.id,expiryDate:'2099-01-01'},'http-receipt');assert.equal(state.orders.find(o=>o.id===order.id).status,'received');
 assert.equal((await fetch(base+'/api/state',{headers:{Origin:'https://untrusted.example'}})).status,403);
 assert.equal((await fetch(base+'/.data/inventory.json')).status,404);assert.equal((await fetch(base+'/server/store.js')).status,404);
 const ask=await fetch(base+'/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'milk stock'})}).then(r=>r.json());assert.match(ask.answer,/UHT milk/);
});

test('backup restores durable request IDs and no-op scans do not invalidate owner review',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'vyapaar-backup-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'state.json'),store=await createStore(file);const before=await store.read();
 const scanned=await store.scan();assert.equal(scanned.revision,before.revision);
 const action={type:'sale',productId:'milk',quantity:1};await store.mutate(action,scanned.revision,'backup-sale-0001');
 const backup=await store.backup();assert.ok(backup.requests.some(r=>r.key==='backup-sale-0001'));
 const restoredFile=join(dir,'restored.json');await writeFile(restoredFile,JSON.stringify(backup));
 const restored=await createStore(restoredFile);const result=await restored.mutate(action,scanned.revision,'backup-sale-0001');
 assert.equal(result.products.find(p=>p.id==='milk').available,8);
});
