import test from 'node:test';
import assert from 'node:assert/strict';
import {farmDayAt,periodId,ensurePeriod,recordStat,periodDefinitions,periodProgress,periodClaimStatus,claimPeriod,ACHIEVEMENTS,ACHIEVEMENT_TRACKS,achievementProgress,claimAchievement,dailyOrders,doneOrders,canDeliver,deliverOrder} from '../quest-rules.js';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const crops=vm.runInNewContext(html.slice(html.indexOf('const crops='),html.indexOf('const fresh='))+'crops').slice(0,9);
const unlock=vm.runInNewContext(html.slice(html.indexOf('const unlock='),html.indexOf('game.layout=game.layout||{}'))+'unlock');
const fruit=vm.runInNewContext(html.slice(html.indexOf('const orchard='),html.indexOf('game.orchardIds='))+'orchard');
const farm=vm.runInNewContext(html.slice(html.indexOf('const farmKinds='),html.indexOf('farmKinds[3].home='))+'farmKinds',{FARM_PRODUCT_HOURS:[2,2,2,2,2]}).slice(0,5);
const now=Date.UTC(2026,11,17,1),day=farmDayAt(now),H=3600000;
const state=()=>({coins:1000,xp:123,stock:Array(9).fill(100),farmStock:Array(5).fill(100),fruitStock:Array(5).fill(100),plots:Array(9).fill(null),stats:{plant:10,harvest:10,sell:500,feed:5,product:6,decor:2},claimed:[0,3],orders:{day,done:[0,3]},land:{paid:0}});
const orders=level=>dailyOrders(day,level,crops,unlock,farm,fruit);
test('old order IDs and exact rewards preserved; no unavailable produce or duplicate IDs',()=>{
 for(let lv=1;lv<=50;lv++){
  const all=orders(lv),old=crops.map((_,i)=>i).filter(i=>unlock[i]<=lv).slice(0,3);
  assert.equal(new Set(all.map(d=>d.id)).size,all.length);
  for(const i of old){const d=all.find(x=>x.id===i),q=3+(day+i)%3;assert.equal(d.items[0].n,q);assert.equal(d.reward,Math.ceil(crops[i].price*q*1.25));assert.equal(d.xp,15)}
  for(const d of all){assert.ok(d.lv<=lv);for(const a of d.items){const required=a.stock==='stock'?unlock[a.i]:a.stock==='farmStock'?farm[a.i].lv:fruit[a.i].lv;assert.ok(required<=lv);if(a.stock==='stock')assert.ok(a.i<9)}}
 }
 assert.equal(orders(50).length,29);
});
test('orders are stable throughout day and vary across days',()=>{
 assert.deepEqual(orders(10),dailyOrders(day,10,crops,unlock,farm,fruit));
 assert.notEqual(orders(10)[0].items[0].n,dailyOrders(day+1,10,crops,unlock,farm,fruit)[0].items[0].n);
});
test('mixed order delivered once, exact items and rewards; legacy completed order not paid again',()=>{
 const g=state(),d=orders(10).find(x=>x.id==='basket-breakfast'),old=structuredClone(g);
 assert.equal(deliverOrder(g,orders(10).find(x=>x.id===0),day,10,now),false);
 assert.deepEqual(g,old);
 assert.equal(deliverOrder(g,d,day,10,now),true);
 assert.equal(g.coins,old.coins+d.reward);assert.equal(g.xp,old.xp+d.xp);assert.equal(g.stats.order,1);
 for(const a of d.items)assert.equal(g[a.stock][a.i],old[a.stock][a.i]-a.n);
 assert.deepEqual(g.orders.done,[0,3,d.id]);const snapshot=structuredClone(g);
 assert.equal(deliverOrder(g,d,day,10,now),false);assert.deepEqual(g,snapshot);
 assert.equal(deliverOrder(g,orders(10)[1],day,10,now+24*H),false);
});
test('insufficient stock and locked order are atomic',()=>{
 const g=state(),d=orders(10).find(x=>x.id==='basket-breakfast');g.farmStock[1]=0;
 const old=structuredClone(g);assert.equal(canDeliver(g,d),false);
 assert.equal(deliverOrder(g,d,day,10,now),false);assert.deepEqual(g,old);
 assert.equal(deliverOrder(g,d,day,1,now),false);assert.deepEqual(g,old);
});
test('day and week have at most four distinct work categories, moderate rewards, and fixed difficulty',()=>{
 for(let lv=1;lv<=50;lv++)for(const kind of ['day','week']){
  const g=state(),p=ensurePeriod(g,kind,now,lv),defs=periodDefinitions(kind,lv,p);
  assert.ok(defs.length>=3&&defs.length<=4);assert.equal(new Set(defs.map(d=>d.key)).size,defs.length);
  assert.ok(defs.every(d=>['plant','harvest','order','product','fruit'].includes(d.key)));
  assert.ok(defs.reduce((n,d)=>n+d.reward,0)<=(kind==='day'?230:1150));
  assert.deepEqual(defs,periodDefinitions(kind,lv+10,p));
  assert.equal(defs.some(d=>d.key==='fruit')||defs.some(d=>d.key==='product'),lv>=2);
 }
 const p={id:10,missionV2:{level:10}},a=periodDefinitions('day',10,p),b=periodDefinitions('day',10,{...p,id:11});
 assert.ok(a.some(d=>d.key==='fruit'));assert.ok(b.some(d=>d.key==='product'));
});
test('old period keeps baseline and paid claims but rejects every unpaid legacy reward',()=>{
 const g=state(),p={id:periodId('day',now),base:{plant:0,harvest:0,sell:400,feed:5,product:6,decor:2,order:0},claimed:[0]};
 g.periods={day:p};const base=structuredClone(p.base),coins=g.coins,xp=g.xp;
 ensurePeriod(g,'day',now,10);
 assert.deepEqual(p.base,base);assert.deepEqual(p.claimed,[0]);assert.equal(g.coins,coins);assert.equal(g.xp,xp);
 const defs=periodDefinitions('day',10,p),plant=defs.find(d=>d.key==='plant'),harvest=defs.find(d=>d.key==='harvest');
 assert.equal(periodClaimStatus(p,plant),'claimed');assert.equal(periodClaimStatus(p,harvest),'open');
 assert.equal(claimPeriod(g,'day',plant.id,10,now,p.id),false);assert.equal(claimPeriod(g,'day',harvest.id,10,now,p.id),false);
 g.stats.harvest=100;
 // Also reject legacyReady entries saved by the previous preview.
 p.missionV2.legacyReady=[1,'harvest-2','harvest-3'];
 for(const id of [1,'harvest-2','harvest-3'])assert.equal(claimPeriod(g,'day',id,10,now,p.id),false);
 assert.equal(g.coins,coins);assert.equal(g.xp,xp);
 assert.equal(claimPeriod(g,'day',harvest.id,10,now,p.id),true);
 assert.equal(g.coins,coins+harvest.reward);assert.equal(g.xp,xp+harvest.xp);
 assert.equal(claimPeriod(g,'day',harvest.id,10,now,p.id),false);
 assert.deepEqual(p.claimed,[0,harvest.id]);assert.deepEqual(p.base,base);
});
test('new plan pays only once per category per period; old ID cannot be claimed after upgrade',()=>{
 const g=state(),p=ensurePeriod(g,'day',now,10),d=periodDefinitions('day',10,p).find(x=>x.key==='harvest');
 g.stats.harvest+=d.goal;assert.equal(claimPeriod(g,'day',1,10,now,p.id),false);
 const coins=g.coins,xp=g.xp;assert.equal(claimPeriod(g,'day',d.id,10,now,p.id),true);
 assert.equal(g.coins,coins+d.reward);assert.equal(g.xp,xp+d.xp);assert.equal(claimPeriod(g,'day',d.id,50,now,p.id),false);
 assert.equal(claimPeriod(g,'day','harvest-2',50,now,p.id),false);
});
test('first action after midnight counts; existing weekly baseline unchanged',()=>{
 const g=state(),oldDay=ensurePeriod(g,'day',now,1),oldWeek=ensurePeriod(g,'week',now,1);
 const next=(day+1)*86400000-25200000;
 recordStat(g,'plant',1,next);
 const p=ensurePeriod(g,'day',next,2),w=ensurePeriod(g,'week',next,2);
 assert.notEqual(p.id,oldDay.id);assert.equal(p.base.plant,10);assert.equal(p.claimed.length,0);
 assert.equal(periodProgress(g,p,periodDefinitions('day',2,p).find(d=>d.key==='plant')),1);assert.equal(p.missionV2.level,2);
 assert.equal(w,oldWeek);assert.equal(w.missionV2.level,1);
 assert.equal(claimPeriod(g,'day','v2:plant',2,next,oldDay.id),false);
});
test('achievement legacy IDs and rewards preserved; 65 unique, level-gated milestones',()=>{
 assert.equal(ACHIEVEMENTS.length,65);assert.equal(new Set(ACHIEVEMENTS.map(d=>d.id)).size,65);
 assert.deepEqual(ACHIEVEMENTS.slice(0,6).map(d=>[d.id,d.goal,d.reward]),[[0,5,25],[1,5,40],[2,100,30],[3,2,20],[4,3,45],[5,1,20]]);
 const g=state();assert.equal(claimAchievement(g,0,50),false);
 g.plots=Array(18).fill(null);let d=ACHIEVEMENTS.find(x=>x.id==='plots:1');assert.equal(achievementProgress(g,d),18);
 assert.equal(claimAchievement(g,d.id,2),false);assert.equal(claimAchievement(g,d.id,3),true);
 assert.deepEqual(g.claimed,[0,3,d.id]);assert.equal(claimAchievement(g,d.id,3),false);
});

test('all 65 milestones preserve identifiers, goals, levels, rewards and XP; unique meaningful titles in 13 tracks',()=>{
 const hash=createHash('sha256').update(JSON.stringify(ACHIEVEMENTS.map(({name,...d})=>d))).digest('hex');
 assert.equal(hash,'03dfceedc46702e9226a440ff45e338d2f11ca6c8a313b701254bcd56f136ec1');
 assert.equal(ACHIEVEMENT_TRACKS.length,13);assert.equal(new Set(ACHIEVEMENTS.map(d=>d.name)).size,65);
 assert.ok(ACHIEVEMENTS.every(d=>typeof d.name==='string'&&!/\s\d+$/.test(d.name)&&ACHIEVEMENT_TRACKS.some(t=>t.key===d.key&&t.unit)));
 for(const t of ACHIEVEMENT_TRACKS){const ds=ACHIEVEMENTS.filter(d=>d.key===t.key);assert.ok(ds.length>=4);assert.ok(ds.every((d,i)=>!i||d.lv>=ds[i-1].lv));}
});
test('weekly carryover cannot stack a new reward on an old paid category and expires at the normal weekly reset',()=>{
 const g=state(),p={id:periodId('week',now),base:{plant:10,harvest:0,sell:0,product:0,order:0,fruit:0},claimed:['harvest-2']};
 g.stats.harvest=200;g.stats.product=50;g.periods={week:p};
 ensurePeriod(g,'week',now,20);const d=periodDefinitions('week',20,p).find(x=>x.key==='harvest');
 assert.equal(periodClaimStatus(p,d),'claimed');assert.equal(claimPeriod(g,'week',d.id,20,now,p.id),false);
 p.missionV2.legacyReady=['products'];assert.equal(claimPeriod(g,'week','products',20,now,p.id),false);
 const before=structuredClone(g);assert.equal(claimPeriod(g,'week','harvest-4',50,now,p.id),false);assert.deepEqual(g,before);
 const later=now+7*24*H,q=ensurePeriod(g,'week',later,20);assert.notEqual(q.id,p.id);assert.deepEqual(q.claimed,[]);assert.equal(q.missionV2.legacyReady,undefined);
 assert.equal(periodClaimStatus(q,d),'open');assert.equal(claimPeriod(g,'week','products',20,later,p.id),false);
});

test('current plan stays full despite paid old tasks, which cannot be claimed again',()=>{
 const g=state(),p={id:periodId('day',now),base:{},claimed:[0,'harvest-2','sell-3','v2:order']};g.periods={day:p};ensurePeriod(g,'day',now,5);
 const before=structuredClone(g),defs=periodDefinitions('day',5,p);assert.equal(defs.length,4);assert.ok(defs.every(d=>d.id.startsWith('v2:')));
 assert.equal(defs.filter(d=>periodClaimStatus(p,d)==='claimed').length,3);assert.deepEqual(g,before);assert.equal(claimPeriod(g,'day','v2:plant',5,now,p.id),false);
 const q=ensurePeriod(g,'day',now+24*H,5);assert.equal(periodDefinitions('day',5,q).length,4);assert.ok(periodDefinitions('day',5,q).every(d=>periodClaimStatus(q,d)==='open'));
});
