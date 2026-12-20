import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';import {setTimeout as delay} from 'node:timers/promises';
import {createPairCode,resolvePiIdentity,LINK_TTL} from '../api/pi-link-core.js';
import {createSessions} from '../api/session-core.js';
import {initializeNewLanguage,getAccountLanguage} from '../api/language-core.js';
import {indexGiftAccount,readGiftState} from '../api/gifts-core.js';
const P='luckyfarm:v6:',hash=s=>createHash('sha256').update(s).digest('hex'),piId=uid=>hash('pi:'+uid);
test('real isolated Redis: Pi pairing preserves existing web farm, gift ledger, friendships, preferences and credentials; no merge or replay',async t=>{
 const socket='/tmp/lucky-pi-link-test-'+process.pid+'.sock',server=spawn('redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:'ignore'});let spawnError;server.on('error',e=>spawnError=e);t.after(()=>server.kill());
 const redis=async args=>JSON.parse(execFileSync('redis-cli',['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));let ready=false;for(let i=0;i<50;i++){if(spawnError)throw spawnError;try{if(await redis(['PING'])==='PONG'){ready=true;break}}catch{}await delay(50)}assert.ok(ready);
 const web={id:hash('password:oldweb'),provider:'password',name:'oldweb'};
 const snapshot=JSON.stringify({rev:17,state:{coins:5829,xp:6178,giftNet:42,plots:Array(18).fill(null),stock:[1,2,3,4,5],decor:[3,4,6],claimed:['farm-rank:5']}});
 const keys=[P+'state:'+web.id,P+'gift-net:'+web.id,P+'ui-language:'+web.id,P+'credentials:'+web.name];
 const values=[snapshot,'42','vi','original-password-record'];
 await redis(['MSET',...keys.flatMap((k,i)=>[k,values[i]])]);
 const friend=hash('password:friend'),friends=P+'friends-v1:'+web.id,relationship=JSON.stringify({id:friend,name:'friend',level:5,status:'accepted'});await redis(['HSET',friends,friend,relationship]);
 const old={uid:'old-pi',username:'oldpi'},oldId=piId(old.uid),oldState=P+'state:'+oldId;
 await redis(['SET',oldState,snapshot]);await indexGiftAccount(redis,{id:oldId,provider:'pi',name:'@oldpi'});
 const pair=await createPairCode(redis,web);assert.equal(pair.expiresIn,LINK_TTL);assert.match(pair.code,/^[a-f0-9]{64}$/);
 assert.equal(await redis(['TTL',P+'pi-pair-code-v1:'+hash(pair.code)])<=LINK_TTL,true);
 await assert.rejects(resolvePiIdentity(redis,old,pair.code),{status:409});assert.equal(await redis(['GET',oldState]),snapshot);
 assert.equal((await resolvePiIdentity(redis,old)).id,oldId);
 const pi={uid:'new-pi',username:'newpi'},linked=await resolvePiIdentity(redis,pi,pair.code);assert.deepEqual(linked,{id:web.id,provider:'pi',name:'@newpi'});
 assert.deepEqual(await resolvePiIdentity(redis,pi),linked);
 await initializeNewLanguage(redis,linked);await indexGiftAccount(redis,linked);
 assert.deepEqual(await redis(['MGET',...keys]),values);assert.equal(await redis(['HGET',friends,friend]),relationship);
 assert.equal((await getAccountLanguage(redis,linked)).language,'vi');
 assert.equal((await readGiftState(redis,linked.id)).state.coins,5829);
 assert.equal(await redis(['EXISTS',P+'state:'+piId(pi.uid)]),0);
 await assert.rejects(resolvePiIdentity(redis,{uid:'attacker',username:'attacker'},pair.code),{status:409});
 await assert.rejects(createPairCode(redis,web),{status:409});
 const sessions=createSessions(redis),s=await sessions.login({headers:{}},web,true);
 await assert.rejects(sessions.resume(s.ticket,'pi'),{status:401});
 assert.deepEqual((await sessions.resume(s.ticket)).account,web); // rejection never consumes Web ticket
 const piSession=await sessions.login({headers:{}},linked,true),verified=await sessions.resume(piSession.ticket,'pi');assert.equal(verified.account.id,web.id);
 assert.deepEqual(await redis(['MGET',...keys]),values);
 // An existing Pi claim (even without a farm) cannot be silently merged.
 const other={id:hash('password:other'),provider:'password',name:'other'};await redis(['SET',P+'state:'+other.id,snapshot]);
 const untouched={uid:'claimed-pi',username:'claimedpi'};await resolvePiIdentity(redis,untouched);
 const code2=await createPairCode(redis,other);await assert.rejects(resolvePiIdentity(redis,untouched,code2.code),{status:409});
 // Competing Pi users holding one code: at most one can bind, and no original state changes.
 const pairUsers=[{uid:'one',username:'one'},{uid:'two',username:'two'}];
 const results=await Promise.allSettled(pairUsers.map(u=>resolvePiIdentity(redis,u,code2.code)));
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.filter(x=>x.status==='rejected').length,1);assert.equal(await redis(['GET',P+'state:'+other.id]),snapshot);
});
