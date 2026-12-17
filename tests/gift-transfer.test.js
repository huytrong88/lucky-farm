import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {sendGift,readGiftState,STATE_CAS,netKey,indexGiftAccount,lookupGiftRecipient} from '../api/gifts-core.js';
import {withGiftNet,giftTarget,validGiftAmount} from '../gift-rules.js';
import {reconcile} from '../sync-core.js';
const hash=v=>createHash('sha256').update(v).digest('hex');
const a={id:hash('password:alice'),provider:'password',name:'alice'},b={id:hash('password:bob'),provider:'password',name:'bob'};
const sk=id=>'luckyfarm:v6:state:'+id;
const state=(coins)=>({coins,xp:5,plots:Array(9).fill(null),stock:[0,0,0,0,0]});
const snap=(coins,rev=1)=>({rev,state:state(coins)});
test('gift validation',()=>{assert.equal(giftTarget(' Alice ').name,'alice');assert.equal(giftTarget('@Bob').provider,'pi');assert.equal(giftTarget('a b'),null);for(const n of [0,-1,1.5,1001,NaN])assert.equal(validGiftAmount(n),false);assert.equal(validGiftAmount(1000),true)});
test('offline edits retain received gift exactly once',()=>{const j={state:state(80),rev:1,dirty:true,flight:null,conflict:false};const cloud={rev:1,state:withGiftNet(state(100),50),giftNet:50};const r=reconcile(j,cloud,()=>true);assert.equal(r.state.coins,130);assert.equal(r.dirty,true);assert.equal(r.conflict,false);assert.equal(reconcile(r,cloud,()=>true).state.coins,130)});
test('stale flight rebuilt after incoming gift',()=>{const s=state(80),j={state:s,rev:1,dirty:true,flight:{id:'flight-old',rev:1,state:s},conflict:false};const r=reconcile(j,{rev:1,state:withGiftNet(state(100),50),giftNet:50},()=>true);assert.equal(r.state.coins,130);assert.equal(r.flight,null);assert.equal(r.conflict,false)});
test('negative reconciliation keeps conflict instead of deleting local',()=>{const j={state:state(10),rev:1,dirty:true,flight:null,conflict:false};const r=reconcile(j,{rev:1,state:withGiftNet(state(100),-50),giftNet:-50},()=>true);assert.equal(r.state.coins,10);assert.equal(r.conflict,true)});
test('Redis atomic transfers, receipts and save races',async t=>{
  // A private ephemeral Unix socket; never use production credentials.
  const socket='/tmp/lucky-gift-test-'+process.pid+'.sock';
  const server=spawn('redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:'ignore'});
  let spawnError;server.on('error',e=>{spawnError=e});
  t.after(()=>{server.kill()});
  const redis=async args=>JSON.parse(execFileSync('redis-cli',['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));
  let ready=false;for(let i=0;i<50;i++){if(spawnError)throw spawnError;try{if(await redis(['PING'])==='PONG'){ready=true;break}}catch{}await delay(50)}
  assert.ok(ready,'isolated Redis available');
  const reset=async()=>{await redis(['FLUSHDB']);await redis(['MSET',sk(a.id),JSON.stringify(snap(6000)),sk(b.id),JSON.stringify(snap(100))])};
  const tx=(n,amount=100,net=0,recipient='bob')=>({id:'gift-test-id-'+String(n).padStart(6,'0'),amount,net,recipient,recipientId:recipient.startsWith("@")?hash("pi:unique"):hash("password:"+recipient),rev:1,accountId:a.id});
  await reset();
  const found=await lookupGiftRecipient(redis,a,{recipient:"bob",accountId:a.id});assert.equal(found.recipientId,b.id);assert.equal(found.level,1);await assert.rejects(lookupGiftRecipient(redis,a,{recipient:"missing",accountId:a.id}),{status:404});await assert.rejects(sendGift(redis,a,{...tx(99),recipientId:a.id}),{status:409});const first=await sendGift(redis,a,tx(1));assert.equal(first.amount,100);
  assert.equal((await readGiftState(redis,a.id)).state.coins,5900);assert.equal((await readGiftState(redis,b.id)).state.coins,200);
  assert.deepEqual(await sendGift(redis,a,tx(1)),first);assert.equal((await readGiftState(redis,b.id)).state.coins,200);
  await assert.rejects(sendGift(redis,a,tx(1,101)),{status:409});
  await assert.rejects(sendGift(redis,a,tx(2)),{status:409});
  await assert.rejects(sendGift(redis,a,tx(2,100,-100,'alice')),{status:400});
  await assert.rejects(sendGift(redis,a,tx(2,100,-100,'missing')),{status:404});
  const stale={rev:2,state:state(5999),writeId:'save-1',writeHash:'h1'};
  const cas=(id,rev,s,schema='')=>redis(['EVAL',STATE_CAS,'2',sk(id),netKey(id),String(rev),JSON.stringify(s),s.writeId,s.writeHash,schema]);
  assert.equal(await cas(a.id,1,stale),-3);
  const adjusted={...stale,state:withGiftNet(stale.state,-100)};assert.equal(await cas(a.id,1,adjusted),2);assert.equal(await cas(a.id,1,adjusted),2);
  assert.equal((await readGiftState(redis,a.id)).state.coins,5899);
  // A legacy client cannot overwrite a variable-sized farm even with a current revision.
  const partial={rev:3,state:{...adjusted.state,plots:Array(10).fill(null),plotSlotsV2:true},writeId:'plot-save-1',writeHash:'ph1'};
  assert.equal(await cas(a.id,2,partial,'2'),3);
  const legacy={rev:4,state:adjusted.state,writeId:'legacy-save-1',writeHash:'lh1'};
  assert.equal(await cas(a.id,3,legacy),-4);
  assert.deepEqual((await readGiftState(redis,a.id)).state,partial.state);
  const full={rev:4,state:{...partial.state,plots:Array(18).fill(null)},writeId:'plot-save-2',writeHash:'ph2'};
  assert.equal(await cas(a.id,3,full,'2'),4);
  assert.equal(await cas(a.id,4,{...legacy,rev:5}),-4);
  assert.equal((await readGiftState(redis,a.id)).state.plots.length,18);

  await reset();
  await redis(['SET',sk(a.id),JSON.stringify(snap(50))]);await assert.rejects(sendGift(redis,a,tx(1)),{status:400});assert.equal((await readGiftState(redis,b.id)).state.coins,100);
  await reset();for(let i=0;i<5;i++)await sendGift(redis,a,tx(i+1,1000,-i*1000));await assert.rejects(sendGift(redis,a,tx(6,1,-5000)),{status:400});
  assert.equal((await readGiftState(redis,a.id)).state.coins,1000);assert.equal((await readGiftState(redis,b.id)).state.coins,5100);
  await reset();const pi={id:hash('pi:unique'),provider:'pi',name:'@Example'};await indexGiftAccount(redis,pi);await redis(['SET',sk(pi.id),JSON.stringify(snap(20))]);await sendGift(redis,a,tx(1,10,0,'@Example'));assert.equal((await readGiftState(redis,pi.id)).state.coins,30);
});
