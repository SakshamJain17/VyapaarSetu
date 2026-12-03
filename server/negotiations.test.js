import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createNegotiations} from './negotiations.js';

test('shared stock reservations, settlement and retries survive restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'agentx-service-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const file = join(dir, 'negotiations.json');
  let service = await createNegotiations({file});
  const catalogue = await service.catalogue();
  const product = catalogue.products.find(p=>p.stock===1 && p.floor<=p.price);
  const first = await service.create({mode:'deterministic',buyer:'manual',items:[{sku:product.sku,qty:1}]});
  const second = await service.create({mode:'deterministic',buyer:'manual',items:[{sku:product.sku,qty:1}]});
  const offer = await service.turn({id:first.id,revision:0,requestId:'first-offer',message:{type:'request',items:[{sku:product.sku,qty:1,unit_price:1}]}});
  assert.equal(offer.engine.last_offer[0].qty,1);
  await assert.rejects(service.create({mode:'deterministic',buyer:'manual',items:[{sku:product.sku,qty:1}]}),/available stock/);
  const blocked = await service.turn({id:second.id,revision:0,requestId:'blocked-offer',message:{type:'request',items:[{sku:product.sku,qty:1,unit_price:1}]}});
  assert.equal(blocked.status,'walked');
  const payload = {id:first.id,revision:offer.revision,requestId:'settlement-once',message:{type:'accept',items:[{sku:product.sku,qty:900,unit_price:1}]}};
  const settled = await service.turn(payload);
  assert.equal(settled.status,'deal');
  assert.equal(settled.deal[0].qty,1);
  service = await createNegotiations({file});
  const replay = await service.turn(payload);
  assert.equal(replay.profit,settled.profit);
  const state = await service.catalogue();
  assert.equal(state.remaining[product.sku],0);
  assert.equal(state.summary.deals,1);
  await assert.rejects(service.turn({...payload,requestId:'stale-revision'}),/Session changed/);
});

test('cancelled session releases its quoted inventory reservation', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'agentx-cancel-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const service=await createNegotiations({file:join(dir,'state.json')});
  const product=(await service.catalogue()).products.find(p=>p.stock>0);
  const session=await service.create({mode:'deterministic',buyer:'manual',items:[{sku:product.sku,qty:1}]});
  const offered=await service.turn({id:session.id,revision:0,requestId:'offer-reserved',message:{type:'request',items:[{sku:product.sku,qty:1,unit_price:1}]}});
  assert.equal((await service.catalogue()).reserved[product.sku],1);
  await service.turn({id:session.id,revision:offered.revision,requestId:'cancel-reserved',cancel:true});
  assert.equal((await service.catalogue()).reserved[product.sku],undefined);
});
