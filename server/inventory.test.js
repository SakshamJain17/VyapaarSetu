import test from 'node:test';
import assert from 'node:assert/strict';
import {createSeed,monitor,apply,committed,usableStock,importInventory,answer,analyse} from './inventory.js';
const day='2026-11-20';
function seed(){return monitor(createSeed(day),day)}
test('automatic plans fit budget, exclude slow stock, respect packs and need approval',()=>{
 const s=seed(),drafts=s.orders;assert.ok(drafts.length>0);assert.equal(committed(s),0);assert.ok(drafts.reduce((n,o)=>n+o.totalPaise,0)<=s.budgetPaise);
 for(const o of drafts){assert.equal(o.status,'draft');for(const l of o.lines){assert.equal(l.quantity%l.pack,0);assert.ok(!['chips','biscuits'].includes(l.productId))}}
 assert.ok(analyse(s,day).alerts.some(a=>a.kind==='expired'));assert.equal(usableStock(s.products.find(p=>p.id==='biscuits'),day),96);
});
test('approval reserves budget, receipt changes stock once, repeated receipt is rejected',()=>{
 const s=seed();const o=s.orders[0],line=o.lines[0],p=s.products.find(p=>p.id===line.productId),before=usableStock(p,day);
 apply(s,{type:'approve',orderId:o.id},day);assert.equal(committed(s),o.totalPaise);assert.equal(usableStock(p,day),before);
 apply(s,{type:'receive',orderId:o.id,expiryDate:'2027-02-01'},day);assert.equal(usableStock(p,day),before+line.quantity);assert.equal(committed(s),o.totalPaise);
 assert.throws(()=>apply(s,{type:'receive',orderId:o.id,expiryDate:'2027-02-01'},day),/Only approved/);
});
test('cannot receive without approval, lower budget below commitments or sell expired stock',()=>{
 const s=seed();const o=s.orders[0];assert.throws(()=>apply(s,{type:'receive',orderId:o.id,expiryDate:'2027-02-01'},day),/Only approved/);
 apply(s,{type:'approve',orderId:o.id},day);assert.throws(()=>apply(s,{type:'budget',amountPaise:0},day),/lower/);
 assert.throws(()=>apply(s,{type:'sale',productId:'biscuits',quantity:97},day),/Not enough/);
});
test('sale uses earliest sellable expiry, refreshes draft and prevents oversell',()=>{
 const s=seed(),p=s.products.find(p=>p.id==='milk');p.batches.push({id:'early',quantity:2,expiry:'2026-11-21'});
 apply(s,{type:'sale',productId:'milk',quantity:3},day);assert.equal(p.batches.find(b=>b.id==='early').quantity,0);assert.equal(usableStock(p,day),8);
 assert.throws(()=>apply(s,{type:'sale',productId:'milk',quantity:9},day),/Not enough/);
});
test('cancelled drafts remain dismissed for the day, zero budget produces no drafts',()=>{
 const s=seed(),o=s.orders[0],ids=o.lines.map(l=>l.productId);apply(s,{type:'cancel',orderId:o.id},day);monitor(s,day);assert.ok(!s.orders.filter(o=>o.status==='draft').flatMap(o=>o.lines).some(l=>ids.includes(l.productId)));
 apply(s,{type:'budget',amountPaise:0},day);assert.equal(s.orders.filter(o=>o.status==='draft').length,0);assert.ok(s.lastScan.unfundedProducts.length>0);
});
test('CSV validation rejects duplicate IDs, impossible dates and fractional units atomically',()=>{
 const csv='id,name,supplier,cost,stock,daily_demand,pack,lead_days,expiry\na,Atta,Shop,1.25,5,2,1,1,2027-01-01';assert.equal(importInventory(csv)[0].costPaise,125);
 assert.throws(()=>importInventory(csv+'\na,Atta,Shop,1.25,5,2,1,1,2027-01-01'),/unique/);
 assert.throws(()=>importInventory(csv.replace('2027-01-01','2027-02-30')),/valid/);
 assert.throws(()=>importInventory(csv.replace('1.25,5','1.25,5.2')),/whole/);
 const s=seed();apply(s,{type:'approve',orderId:s.orders[0].id},day);assert.throws(()=>apply(s,{type:'import',csv},day),/approved orders/);
});
test('specific product and Hindi aliases resolve to their own records',()=>{
 const s=seed();assert.match(answer(s,'नमक स्टॉक',day),/Tata salt/);assert.doesNotMatch(answer(s,'नमक स्टॉक',day),/UHT milk/);
 assert.match(answer(s,'budget',day),/Remaining/);
});
test('disposal removes expired quantities without changing sellable stock',()=>{
 const s=seed(),p=s.products.find(p=>p.id==='biscuits');const before=usableStock(p,day);apply(s,{type:'dispose',productId:p.id},day);assert.equal(usableStock(p,day),before);assert.ok(!analyse(s,day).alerts.some(a=>a.productId===p.id&&a.kind==='expired'));
});
