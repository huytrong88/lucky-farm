import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';import {setTimeout as delay} from 'node:timers/promises';
import {createSessions} from '../api/session-core.js';import {initializeNewLanguage,getAccountLanguage,putAccountLanguage,languageKey} from '../api/language-core.js';
test('real Redis stores isolated account languages, recognizes new Pi sign-ins, and never mutates snapshots or gift ledger',async t=>{
 const socket='/tmp/lucky-lang-test-'+process.pid+'.sock',server=spawn('redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:'ignore'});let spawnError;server.on('error',e=>spawnError=e);t.after(()=>server.kill());
 const redis=async args=>JSON.parse(execFileSync('redis-cli',['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));let ready=false;for(let i=0;i<50;i++){if(spawnError)throw spawnError;try{if(await redis(['PING'])==='PONG'){ready=true;break}}catch{}await delay(50)}assert.ok(ready);
 const old={id:'a'.repeat(64),provider:'pi',name:'@existing'},newPi={id:'b'.repeat(64),provider:'pi',name:'@new'},registration={id:'c'.repeat(64),provider:'password',name:'newuser'};
 const prefix='luckyfarm:v6:',farm=prefix+'state:'+old.id,net=prefix+'gift-net:'+old.id,piIndex=prefix+'gift-pi-id:'+old.id,credentials=prefix+'credentials:'+registration.name;
 const original=JSON.stringify({rev:22,state:{coins:5829,xp:6178,plots:Array(9).fill(null),stock:[2,4,6,8,10],claimed:['farm-rank:5']}});
 await redis(['MSET',farm,original,net,'123',piIndex,old.name,credentials,'existing-credential-record']);
 await initializeNewLanguage(redis,old);assert.equal((await getAccountLanguage(redis,old)).language,null);
 await Promise.all([initializeNewLanguage(redis,newPi),initializeNewLanguage(redis,newPi)]);await initializeNewLanguage(redis,registration,true);
 assert.equal((await getAccountLanguage(redis,newPi)).language,'en');assert.equal((await getAccountLanguage(redis,registration)).language,'en');
 // Test the same session identity APIs used by the actual password/Pi routes.
 const sessions=createSessions(redis),login=await sessions.login({headers:{}},newPi,true),active=await sessions.resume(login.ticket),verified=await sessions.session({headers:{'x-lucky-session':active.token}});
 await putAccountLanguage(redis,verified,{accountId:newPi.id,language:'vi'});await initializeNewLanguage(redis,newPi);assert.equal((await getAccountLanguage(redis,newPi)).language,'vi');
 await assert.rejects(putAccountLanguage(redis,verified,{accountId:old.id,language:'en'}),{status:409});
 const results=await Promise.all([putAccountLanguage(redis,old,{accountId:old.id,language:'vi',initialize:true}),putAccountLanguage(redis,old,{accountId:old.id,language:'en',initialize:true})]);
 assert.equal(results[0].language,results[1].language);
 assert.deepEqual(await redis(['MGET',farm,net,piIndex,credentials]),[original,'123',old.name,'existing-credential-record']);
 assert.equal(await redis(['GET',languageKey(newPi.id)]),'vi');assert.equal(await redis(['GET',languageKey(registration.id)]),'en');
});
