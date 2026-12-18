import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {projectFarm,MAX_FRIENDS,FRIEND_PAGE_SIZE} from '../friend-view-rules.js';
const now=Date.UTC(2026,11,18,4),H=3600000;
const building=-(2**40),tree=-1,chicken=-1000001,coop=-1000002,road=16,road2=17;
const state=()=>({
 coins:98765,xp:500,stock:[9,8,7,6,5],seeds:[1,2,3,4,5],giftNet:50,stats:{plant:8},orders:{done:[1]},claimed:[0],
 plots:[{type:0,at:now-H,last:now-1000,duration:5*60000,growth:150000,dryAt:now+H,pest:false,fed:false},...Array(9).fill(null)],plotSlotsV2:true,
 layout:{'plot-0':{x:4.5,z:7.5,angle:Math.PI/2,stored:false},'plot-1':{x:0,z:0,stored:true}},tilled:{2:true},
 land:{cells:['0,0','0,1','0,0','1,0']},decor:[building,tree,chicken,coop,road,road2,3],
 buildingIds:{[building]:5},farmIds:{[chicken]:0,[coop]:5},orchardIds:{[tree]:0},roadIds:[road,road2],roadTypes:{[road]:0,[road2]:0},
 positions:{[building]:{x:10,z:12,angle:.5},[tree]:{x:2,z:8,treeAt:now-3*H,mature:true},
 [chicken]:{x:5,z:5,home:coop,age:H,last:now,food:now+H,water:now+H,male:false},
 [coop]:{x:12,z:7,angle:0},[road]:{x:1.5,z:1.5},[road2]:{x:1.5,z:4.5},3:{x:0,z:0,stored:true}}
});
test('visual projection preserves exact placed coordinates, arbitrary plot sizes and hidden stored objects',()=>{
 const g=state(),before=structuredClone(g),v=projectFarm(g,now);
 assert.deepEqual(g,before);assert.equal(v.version,1);assert.equal(v.plots.length,9);assert.deepEqual(v.land,[[0,0],[0,1],[1,0]]);
 assert.equal(v.plots[0].x,4.5);assert.equal(v.plots[0].z,7.5);assert.equal(v.plots[0].angle,Math.PI/2);
 assert.equal(v.plots[0].crop.name,'Ngô');assert.ok(v.plots[0].crop.progress>.5);
 assert.equal(v.plots[1].tilled,true);assert.equal(v.objects.length,6);
 const tractor=v.objects.find(o=>o.model==='farm-tractor-and-hay-trailer');assert.deepEqual([tractor.x,tractor.z,tractor.angle],[10,12,.5]);
 const orange=v.objects.find(o=>o.model==='orchard-0');assert.equal(orange.progress,.5);assert.equal(orange.mature,true);
 const hen=v.objects.find(o=>o.name==='Gà con');assert.equal(hen.x,11.15);assert.equal(hen.z,8);
 const paths=v.objects.filter(o=>o.kind==='road');assert.equal(paths.length,2);assert.equal(paths[0].model,'path-tile-end');assert.equal(paths[1].angle,Math.PI);
});
test('friend snapshot explicitly excludes balances, inventory, private history, positions and underlying save keys',()=>{
 const v=projectFarm(state(),now);assert.deepEqual(Object.keys(v).sort(),['land','objects','plots','truncated','version']);
 const json=JSON.stringify(v);
 for(const key of ['coins','stock','seeds','giftNet','stats','orders','claimed','layout','positions','food','water','home','treeAt','buildingIds','accountId','password'])assert.ok(!json.includes('"'+key+'"'),key);
 assert.ok(!json.includes('98765'));
});
test('invalid old/corrupt visual values bounded, no hang on pathological timestamps',()=>{
 const g=state();g.plots[0]={type:0,at:1e300,last:1e300,dryAt:1e300,duration:1e-100,growth:0};g.positions[building].x=1e300;g.land={cells:['bad','1e100,0','9999,0']};
 const v=projectFarm(g,now);assert.equal(v.plots[0].crop.progress,0);assert.equal(v.land.length,100);
 assert.ok(v.objects.every(x=>Number.isFinite(x.x)&&Math.abs(x.x)<=2000));assert.ok(v.objects.every(x=>Number.isFinite(x.angle)));
});
test('legacy unplaced layout gets same default positions; placed only, not stored',()=>{
 const v=projectFarm({plots:Array(9).fill(null),decor:[5,6],positions:{6:{stored:true}}},now);
 assert.deepEqual([v.plots[0].x,v.plots[0].z],[-7.5,-1.5]);assert.equal(v.plots.length,9);assert.equal(v.land.length,100);assert.equal(v.objects.length,1);assert.equal(v.objects[0].name,'Máy cày');
});
test('friend visitor integration never swaps or passes game state to viewer, returns to own farm',async()=>{
 const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
 const code=html.slice(html.indexOf('async function openFriendVisit('),html.indexOf('async function openFriends('));
 const game=state(),before=structuredClone(game),friend={id:'b',name:'bob'},snapshot={friendId:'b',name:'bob',level:2,farm:projectFarm(game,now)};
 let opts,views=0;const notices=[];const menu={dataset:{page:'friends'},hidden:false};
 const ctx=vm.createContext({game,friend,friendBusy:false,friendVisitOpen:false,friendMenuEpoch:1,account:{id:'a'},menu,THREE:{},cache:new Map(),cropStages(){},visitBlocked:()=>false,notice:s=>notices.push(s),closeStatus(){},closeObjectPopup(){},friendsRequest:async(action,body)=>{assert.equal(action,'friend-visit');assert.equal(body.friendId,'b');return snapshot},
 showFriendFarm(s,o){assert.equal(s,snapshot);opts=o;views++}});
 vm.runInContext(code,ctx);await vm.runInContext('openFriendVisit(friend)',ctx);
 assert.equal(views,1);assert.equal(ctx.friendVisitOpen,true);assert.equal(menu.hidden,true);
 assert.deepEqual(Object.keys(opts).sort(),['THREE','cache','cropStages','onClose']);assert.deepEqual(game,before);
 opts.onClose();assert.equal(ctx.friendVisitOpen,false);assert.equal(menu.hidden,true);assert.equal(notices.at(-1),'Đã trở về nông trại của bạn');assert.deepEqual(game,before);
 ctx.visitBlocked=()=>true;await vm.runInContext('openFriendVisit(friend)',ctx);assert.equal(views,1);
});
