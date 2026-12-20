import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LANGUAGE_KEY} from '../farm-i18n.js';
import {createAccountLanguage,accountLanguageKey,LEGACY_LANGUAGE_OWNER,REMEMBERED_ACCOUNT} from '../account-language.js';
import {initializeNewLanguage,getAccountLanguage,putAccountLanguage,languageKey,INIT_NEW_PI_LANGUAGE} from '../api/language-core.js';
const a={id:'a'.repeat(64),provider:'password',name:'old'},b={id:'b'.repeat(64),provider:'password',name:'new'},p={id:'c'.repeat(64),provider:'pi',name:'@new'},q={id:'d'.repeat(64),provider:'pi',name:'@old'};
const storage=(initial={})=>{const values=new Map(Object.entries(initial));return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fakeRedis(initial={}){
 const records=new Map(Object.entries(initial)),calls=[];
 const redis=async args=>{
  calls.push(args);const [op,key,value,mode]=args;
  if(op==='GET')return records.get(key)??null;
  if(op==='SET'){if(mode==='NX'&&records.has(key))return null;records.set(key,value);return 'OK'}
  if(op==='EVAL'&&key===INIT_NEW_PI_LANGUAGE){const [_,lua,count,setting,farm,index,lang]=args;if(records.has(farm)||records.has(index)||records.has(setting))return null;records.set(setting,lang);return 'OK'}
  throw Error('Unexpected redis command '+op);
 };
 return {records,calls,redis};
}
function device({initial={},back,account=a,online=true,request}={}){
 const s=storage(initial),view=[],status=[],calls=[];let signed=account,connected=online,time=1;
 const send=async(action,method,body)=>{calls.push({action,method,body,id:signed?.id});if(!connected||!signed)throw Error('offline');return method==='GET'?getAccountLanguage(back.redis,signed):putAccountLanguage(back.redis,signed,body)};
 const prefs=createAccountLanguage({storage:s,request:request??send,render:l=>view.push(l),canSync:id=>connected&&signed?.id===id,onStatus:x=>status.push(x),now:()=>time});
 return {prefs,s,view,status,calls,account:x=>{signed=x},online:x=>{connected=x},advance:n=>{time+=n}};
}
test('server sets English for new password and first Pi accounts; repeated login never overwrites a saved choice',async()=>{
 const back=fakeRedis();
 assert.equal((await getAccountLanguage(back.redis,b)).language,null);
 await initializeNewLanguage(back.redis,b,true);await initializeNewLanguage(back.redis,p);
 assert.equal((await getAccountLanguage(back.redis,b)).language,'en');assert.equal((await getAccountLanguage(back.redis,p)).language,'en');
 await putAccountLanguage(back.redis,b,{accountId:b.id,language:'vi'});await putAccountLanguage(back.redis,p,{accountId:p.id,language:'vi'});
 await initializeNewLanguage(back.redis,b,true);await initializeNewLanguage(back.redis,p);
 assert.equal((await getAccountLanguage(back.redis,b)).language,'vi');assert.equal((await getAccountLanguage(back.redis,p)).language,'vi');
});
test('existing password/Pi identity and existing farm are not reset; migration is set-if-absent',async()=>{
 const farm='luckyfarm:v6:state:'+p.id,index='luckyfarm:v6:gift-pi-id:'+q.id,back=fakeRedis({[farm]:'old-farm',[index]:'@old'});
 await initializeNewLanguage(back.redis,a);await initializeNewLanguage(back.redis,p);await initializeNewLanguage(back.redis,q);
 for(const account of [a,p,q])assert.equal((await getAccountLanguage(back.redis,account)).language,null);
 assert.equal((await putAccountLanguage(back.redis,a,{accountId:a.id,language:'vi',initialize:true})).language,'vi');
 assert.equal((await putAccountLanguage(back.redis,a,{accountId:a.id,language:'en',initialize:true})).language,'vi');
 assert.equal(back.records.get(farm),'old-farm');assert.equal(back.records.get(index),'@old');
});
test('language requests reject anonymous, other-account and invalid locale before writing data',async()=>{
 const back=fakeRedis();
 await assert.rejects(getAccountLanguage(back.redis,null),{status:401});
 await assert.rejects(putAccountLanguage(back.redis,a,{accountId:b.id,language:'vi'}),{status:409});
 for(const language of ['fr','EN','__proto__',null,{},42])await assert.rejects(putAccountLanguage(back.redis,a,{accountId:a.id,language}),{status:400});
 await assert.rejects(putAccountLanguage(back.redis,a,{accountId:a.id,language:'vi',initialize:'true'}),{status:400});
 assert.equal(back.calls.length,0);
});
test('new accounts default English even on a Vietnamese device, old device migration stays with its original account',async()=>{
 const back=fakeRedis();await initializeNewLanguage(back.redis,b,true);await initializeNewLanguage(back.redis,p);
 const d=device({back,initial:{[REMEMBERED_ACCOUNT]:JSON.stringify(a),[LANGUAGE_KEY]:'vi'},account:a});
 d.prefs.select(a.id);assert.equal(d.view.at(-1),'vi');await d.prefs.sync();assert.equal((await getAccountLanguage(back.redis,a)).language,'vi');
 d.s.setItem(REMEMBERED_ACCOUNT,JSON.stringify(b));d.account(b);d.prefs.select(b.id);assert.equal(d.view.at(-1),'en');await d.prefs.sync();
 d.account(p);d.prefs.select(p.id);assert.equal(d.view.at(-1),'en');await d.prefs.sync();
 assert.equal(d.s.getItem(LANGUAGE_KEY),'vi');assert.equal(JSON.parse(d.s.getItem(LEGACY_LANGUAGE_OWNER)).id,a.id);
 assert.equal((await getAccountLanguage(back.redis,b)).language,'en');
});
test('language selected on one device is remembered by account on another and never leaks to a different account',async()=>{
 const back=fakeRedis();await initializeNewLanguage(back.redis,b,true);
 const phone=device({back,account:b});phone.prefs.select(b.id);await phone.prefs.sync();phone.prefs.choose('vi');await phone.prefs.sync();
 const laptop=device({back,account:b,initial:{[LANGUAGE_KEY]:'en'}});laptop.prefs.select(b.id);await laptop.prefs.sync();assert.equal(laptop.view.at(-1),'vi');
 laptop.account(a);laptop.prefs.select(a.id);await laptop.prefs.sync();assert.equal(laptop.view.at(-1),'en');
 laptop.prefs.choose('en');await laptop.prefs.sync();laptop.account(b);laptop.prefs.select(b.id);await laptop.prefs.sync();assert.equal(laptop.view.at(-1),'vi');
 assert.equal(laptop.s.getItem(LANGUAGE_KEY),'en');assert.deepEqual(JSON.parse(laptop.s.getItem(accountLanguageKey(b.id))),{language:'vi',pending:false});
});
test('offline explicit choice survives reload; reconnection syncs only its account and never rewrites the farm or journal',async()=>{
 const farm='luckyfarm:v6:state:'+b.id,gift='luckyfarm:v6:gift-net:'+b.id,journal='lucky-farm-v6-account:'+b.id+':journal-v2',snapshot='{"state":{"coins":5829,"xp":6178},"rev":27}';
 const back=fakeRedis({[farm]:snapshot,[gift]:'123'});await initializeNewLanguage(back.redis,b,true);
 const d=device({back,account:b,online:false,initial:{[journal]:snapshot}});d.prefs.select(b.id);d.prefs.choose('vi');assert.equal(d.view.at(-1),'vi');assert.equal(d.calls.length,0);
 assert.deepEqual(JSON.parse(d.s.getItem(accountLanguageKey(b.id))),{language:'vi',pending:true});assert.equal(d.status.at(-1).pending,true);
 const reloaded=device({back,account:b,online:false,initial:Object.fromEntries(d.s.values)});reloaded.prefs.select(b.id);assert.equal(reloaded.view.at(-1),'vi');
 reloaded.online(true);await reloaded.prefs.sync();assert.equal((await getAccountLanguage(back.redis,b)).language,'vi');assert.equal(reloaded.status.at(-1).pending,false);
 assert.equal(reloaded.s.getItem(journal),snapshot);assert.equal(back.records.get(farm),snapshot);assert.equal(back.records.get(gift),'123');
});
test('server value wins over legacy cache and asynchronous stale responses cannot change another account',async()=>{
 const back=fakeRedis();await initializeNewLanguage(back.redis,b,true);await putAccountLanguage(back.redis,b,{accountId:b.id,language:'en'});
 const cached=device({back,account:b,initial:{[REMEMBERED_ACCOUNT]:JSON.stringify(b),[LANGUAGE_KEY]:'vi'}});
 cached.prefs.select(b.id);await cached.prefs.sync();assert.equal(cached.view.at(-1),'en');
 const get=deferred(),writes=[],d=device({back,account:a,request:async(action,method,body)=>{if(method==='GET')return get.promise;writes.push(body);return {accountId:body.accountId,language:body.language}}});
 d.prefs.select(a.id);const pending=d.prefs.sync();await tick();d.account(b);d.prefs.select(b.id);get.resolve({accountId:a.id,language:'vi'});assert.equal(await pending,false);assert.equal(d.view.at(-1),'en');assert.equal(writes.length,0);
});
test('rapid choices serialize and last selection wins even while initial GET or PUT is in flight',async()=>{
 const back=fakeRedis(),gate=deferred(),writes=[];
 let n=0;const d=device({back,account:b,request:async(_,method,body)=>{if(method==='GET')return {accountId:b.id,language:'en'};writes.push(body.language);if(n++===0)await gate.promise;return {accountId:b.id,language:body.language}}});
 d.prefs.select(b.id);d.prefs.choose('vi');await tick();d.prefs.choose('en');gate.resolve();await d.prefs.sync();
 assert.deepEqual(writes,['vi','en']);assert.equal(d.view.at(-1),'en');assert.equal(d.prefs.hasPending(),false);
 assert.deepEqual(JSON.parse(d.s.getItem(accountLanguageKey(b.id))),{language:'en',pending:false});
});
test('failure to write remains pending; a later successful retry restores account preference without affecting login',async()=>{
 const back=fakeRedis();let fail=true;const d=device({back,account:a,request:async(_,method,body)=>{if(fail)throw Error('network');return method==='GET'?getAccountLanguage(back.redis,a):putAccountLanguage(back.redis,a,body)}});
 d.prefs.select(a.id);d.prefs.choose('vi');await d.prefs.sync();assert.equal(d.prefs.hasPending(),true);assert.equal(d.view.at(-1),'vi');
 fail=false;d.advance(6000);assert.equal(await d.prefs.sync(),true);assert.equal(d.prefs.hasPending(),false);assert.equal((await getAccountLanguage(back.redis,a)).language,'vi');
});
test('language route requires verified session and existing same-origin protection; game uses account scope, not snapshot fields',()=>{
 const api=fs.readFileSync(new URL('../api/account.js',import.meta.url),'utf8'),html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../farm-i18n.js',import.meta.url),'utf8');
 assert.ok(api.indexOf('if(method!==\'GET\')sameOrigin(req)')<api.indexOf("action==='language'"));
 assert.match(api,/action==='language'&&method==='GET'\)\{const u=await session\(req\)/);
 assert.match(api,/action==='language'&&method==='PUT'\)\{const u=await session\(req\)/);
 assert.ok(api.indexOf('initializeNewLanguage(redis,account')<api.indexOf('await indexGiftAccount(redis,account)'));
 assert.match(html,/languagePrefs\.select\(a\.id\)/);assert.match(html,/canSync:id=>account\?\.id===id&&cloudActive&&!sessionMismatch/);
 assert.match(ui,/event\.key===LANGUAGE_KEY&&!accountScoped/);assert.doesNotMatch(html,/game\.language\s*=|journal\.language\s*=/);
});
