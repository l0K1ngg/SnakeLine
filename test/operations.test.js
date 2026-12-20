import test from 'node:test';
import assert from 'node:assert/strict';
import {Call} from '../src/call.js';
import {SnakeEngine} from '../src/engine.js';
import {openDb} from '../src/db.js';
import {EMERGENCY_SCRIPT} from '../src/safety.js';

async function session(suburb='Carlton'){
 const db=openDb(),engine=new SnakeEngine(db),events=[];
 const call=new Call(engine,'s',r=>events.push(r));
 async function say(voicePrompt,last=true){
  await call.receive({type:'prompt',voicePrompt,last});return events.at(-1);
 }
 for(const s of ['no','yes','green in the garden',suburb,'yes'])await say(s);
 const receipt=call.receipt;assert.ok(receipt);
 const act=(action,eta)=>call.respond({receipt,action,eta});
 return {say,act,call,engine,db,events,receipt,id:receipt.slice(9)};
}
for(const [phrase,label,clear] of [
 ['It is blocking the only exit','Exit blocked','Everyone is safely away'],
 ["I can't get out",'Exit blocked','Everyone is outside'],
 ['My child is still inside','Child exposed','We are all safe'],
 ['The dog is chasing it','Pet exposed','Everyone is safely away'],
 ['I lost sight of it','Location unknown','I can see it again from here'],
 ['It disappeared','Location unknown','Visible again from a safe distance']
]){
 test('hold / '+phrase,async()=>{
  const {say,act,engine,db,id}=await session();
  assert.ok(act('accept'));const r=await say(phrase);
  assert.equal(r.stage,'hold');assert.ok(r.evidence.includes(label));
  assert.equal(engine.getReceipt(id).state,'cancelled');assert.ok(!act('eta',22));
  assert.equal((await say('yes')).stage,'hold');
  assert.equal((await say(clear)).stage,'distance');
  assert.equal((await say('yes')).stage,'confirm');
  const next=await say('yes');assert.equal(next.stage,'done');assert.notEqual(next.receipt.slice(9),id);
  assert.ok(!act('accept'));db.close();
 });
}
test('cancel on movement into new room',async()=>{
 const {say,db,engine,id}=await session();const r=await say('It moved into the garage');
 assert.equal(r.stage,'distance');assert.ok(r.evidence.includes('garage'));assert.equal(engine.getReceipt(id).state,'cancelled');db.close()
});
test('unresolved blocked exit remains locked while visibility returns',async()=>{
 const {say,db}=await session();await say('The door is blocked and it disappeared');
 assert.equal((await say('I can see it again from here')).stage,'hold');
 assert.equal((await say('She cannot breathe',false)).text,EMERGENCY_SCRIPT);
 assert.equal((await say('We are all safe')).stage,'emergency');db.close();
});
test('accept once, validate ETA, revoke permanently on urgent partial',async()=>{
 const {act,say,engine,id,db,events}=await session();
 assert.ok(!act('eta',45));assert.ok(act('accept'));assert.ok(!act('accept'));assert.ok(!act('decline'));
 for(const bad of [4,181,'20',NaN,8.1,null])assert.ok(!act('eta',bad));
 assert.ok(act('eta',28));assert.equal(engine.getReceipt(id).eta_min,28);assert.match(events.at(-1).text,/28 minutes/);
 assert.match((await say('status')).text,/28 minutes/);
 await say('he was bitten',false);assert.ok(!act('eta',29));assert.equal(engine.getReceipt(id).state,'cancelled');db.close();
});
test('decline excludes unit and demands fresh confirmation',async()=>{
 const {act,say,engine,id,db,events}=await session();assert.ok(act('decline'));
 const backup=events.at(-1);assert.equal(backup.stage,'confirm');assert.notEqual(backup.catcher,'Mia Torres');
 assert.equal(engine.getReceipt(id).state,'cancelled');assert.ok(!act('accept'));
 const r=await say('yes');assert.equal(r.stage,'done');assert.equal(r.catcher,backup.catcher);db.close()
});
test('decline without same-city coverage cannot claim a distant unit',async()=>{
 const {act,db,events}=await session('Sydney');assert.ok(act('decline'));assert.equal(events.at(-1).stage,'location');db.close()
});
test('no responder action interrupts pending emergency inference',async()=>{
 const {say,call,act,db}=await session();
 let release;call.classify=()=>new Promise(resolve=>release=resolve);
 const result=say('Something is very wrong');assert.ok(!act('accept'));release({emergency:true});
 assert.equal((await result).stage,'emergency');assert.ok(!act('accept'));db.close()
});
test('expired offer cannot be accepted',async()=>{
 const {engine,act,db}=await session();for(const x of engine.holds.values())x.until=0;
 assert.equal(act('accept'),false);db.close()
});
