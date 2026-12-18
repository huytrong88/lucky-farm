import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {friendsKey,searchFriend,listFriends,mutateFriend,visitFriend} from '../api/friends-core.js';
import {indexGiftAccount,netKey} from '../api/gifts-core.js';
import {MAX_FRIENDS} from '../friend-view-rules.js';
const hash=v=>createHash('sha256').update(v).digest('hex');
const account=name=>({id:hash('password:'+name),name,provider:'password'});
const a=account('alice'),b=account('bob'),c=account('charlie'),pi={id:hash('pi:unique-friend'),name:'@example',provider:'pi'};
const sk=id=>'luckyfarm:v6:state:'+id;
const snap=(coins,xp=500)=>JSON.stringify({rev:5,state:{coins,xp,plots:Array(9).fill(null),stock:[0,1,2,3,4],balanceV2:true,layout:{},decor:[],positions:{}}});
const req=(u,f,info={})=>({accountId:u.id,friendId:f.id,recipient:f.name,...info});
test('Redis friend invitations, mutual access, no save mutations, removal and limits',async t=>{
 const socket='/tmp/lucky-friends-test-'+process.pid+'.sock';
 const server=spawn('redis-server',['--port','0','--unixsocket',socket,'--save','','--appendonly','no'],{stdio:'ignore'});
 let spawnError;server.on('error',e=>spawnError=e);t.after(()=>server.kill());
 const redis=async args=>JSON.parse(execFileSync('redis-cli',['-s',socket,'--json',...args.map(String)],{encoding:'utf8'}));
 let ready=false;for(let i=0;i<50;i++){if(spawnError)throw spawnError;try{if(await redis(['PING'])==='PONG'){ready=true;break}}catch{}await delay(50)}
 assert.ok(ready);
 const rawA=snap(1234),rawB=snap(9876);
 await redis(['MSET',sk(a.id),rawA,sk(b.id),rawB,sk(c.id),snap(33),sk(pi.id),snap(29),netKey(a.id),'12',netKey(b.id),'-12']);
 await indexGiftAccount(redis,pi);
 assert.equal((await listFriends(redis,a,{accountId:a.id})).total,0);
 assert.equal((await searchFriend(redis,a,req(a,b))).status,'none');
 await assert.rejects(searchFriend(redis,a,req(c,b)),{status:409});
 await assert.rejects(searchFriend(redis,a,req(a,a)),{status:400});
 await assert.rejects(visitFriend(redis,a,req(a,b)),{status:403});
 await assert.rejects(mutateFriend(redis,a,req(a,b,{friendId:c.id}),'invite'),{status:409});
 assert.equal((await mutateFriend(redis,a,req(a,b),'invite')).status,'outgoing');
 assert.equal((await mutateFriend(redis,a,req(a,b),'invite')).status,'outgoing');
 assert.equal((await mutateFriend(redis,b,req(b,a),'invite')).status,'incoming');
 assert.equal((await listFriends(redis,b,{accountId:b.id})).incoming,1);
 await assert.rejects(visitFriend(redis,b,req(b,a)),{status:403});
 await assert.rejects(mutateFriend(redis,a,req(a,b),'accept'),{status:409});
 assert.equal((await mutateFriend(redis,b,req(b,a),'accept')).status,'accepted');
 assert.equal((await mutateFriend(redis,b,req(b,a),'accept')).status,'accepted');
 const list=await listFriends(redis,a,{accountId:a.id});assert.equal(list.accepted,1);assert.equal(list.items[0].name,'bob');assert.equal(list.items[0].level,4);
 const view=await visitFriend(redis,a,req(a,b));assert.equal(view.name,'bob');assert.equal(view.friendId,b.id);assert.equal(view.farm.plots.length,9);assert.ok(!JSON.stringify(view).includes('9876'));
 assert.equal((await visitFriend(redis,b,req(b,a))).friendId,a.id);
 await assert.rejects(visitFriend(redis,c,req(c,b)),{status:403});
 await assert.rejects(visitFriend(redis,a,req(c,b)),{status:409});
 assert.equal(await redis(['GET',sk(a.id)]),rawA);assert.equal(await redis(['GET',sk(b.id)]),rawB);assert.equal(await redis(['GET',netKey(a.id)]),'12');assert.equal(await redis(['GET',netKey(b.id)]),'-12');
 assert.equal((await mutateFriend(redis,b,req(b,a),'remove')).status,'removed');
 assert.equal((await listFriends(redis,a,{accountId:a.id})).total,0);
 await assert.rejects(visitFriend(redis,a,req(a,b)),{status:403});
 // Invitation cancellation and rejection cannot accidentally grant access.
 await mutateFriend(redis,a,req(a,b),'invite');await mutateFriend(redis,a,req(a,b),'remove');
 await assert.rejects(mutateFriend(redis,b,req(b,a),'accept'),{status:409});
 // Pi friend can rename account without changing the stable relationship ID.
 await mutateFriend(redis,a,req(a,pi),'invite');await mutateFriend(redis,pi,req(pi,a),'accept');
 await indexGiftAccount(redis,{...pi,name:'@renamed'});
 assert.equal((await listFriends(redis,a,{accountId:a.id})).items[0].name,'@renamed');
 assert.equal((await visitFriend(redis,a,req(a,pi))).name,'@renamed');
 // Cap all relationship slots, independently of the game-state database.
 const fields=[];for(let i=0;i<MAX_FRIENDS-1;i++){const id=hash('dummy:'+i);fields.push(id,JSON.stringify({id,name:'dummy_'+i,level:1,status:'outgoing'}))}
 await redis(['HSET',friendsKey(a.id),...fields]);assert.equal((await listFriends(redis,a,{accountId:a.id,page:9})).pages,10);
 await assert.rejects(mutateFriend(redis,a,req(a,c),'invite'),{status:409});
 assert.equal(await redis(['GET',sk(a.id)]),rawA);assert.equal(await redis(['GET',sk(b.id)]),rawB);
});
