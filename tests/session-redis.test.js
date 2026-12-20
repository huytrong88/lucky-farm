import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';import {setTimeout as delay} from 'node:timers/promises';
import {createSessions,HANDOFF_TTL} from '../api/session-core.js';
test('real Redis one-use session transfer rejects concurrent replay and leaves player snapshot and gift ledger untouched',async t=>{
 const socket='/tmp/lucky-session-test-'+process.pid+'.sock',server=spawn('redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:'ignore'});let spawnError;server.on('error',e=>spawnError=e);t.after(()=>server.kill());
 const redis=async args=>JSON.parse(execFileSync('redis-cli',['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));let ready=false;for(let i=0;i<50;i++){if(spawnError)throw spawnError;try{if(await redis(['PING'])==='PONG'){ready=true;break}}catch{}await delay(50)}assert.ok(ready);
 const account={id:'a'.repeat(64),name:'@player',provider:'pi'},key='luckyfarm:v6:state:'+account.id,net='luckyfarm:v6:gift-net:'+account.id,original=JSON.stringify({rev:27,state:{coins:5829,xp:6178,plots:Array(9).fill(null),stock:[5,6,7,8,9]}});await redis(['MSET',key,original,net,'123']);
 const manager=createSessions(redis),login=await manager.login({headers:{}},account,true);assert.match(login.ticket,/^[a-f0-9]{64}$/);
 const results=await Promise.allSettled([manager.resume(login.ticket),manager.resume(login.ticket)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const active=results.find(r=>r.status==='fulfilled').value,req={headers:{'x-lucky-session':active.token}};assert.deepEqual(await manager.session(req),account);
 const next=await manager.handoff(req);await manager.revoke(req);await assert.rejects(manager.resume(next),{status:401});
 assert.equal(await redis(['GET',key]),original);assert.equal(await redis(['GET',net]),'123');
});
