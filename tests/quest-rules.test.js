import test from 'node:test';
import assert from 'node:assert/strict';
import {farmDayAt,periodId,ensurePeriod,recordStat,periodDefinitions,periodProgress,claimPeriod,ACHIEVEMENTS,achievementProgress,claimAchievement,dailyOrders,doneOrders,canDeliver,deliverOrder} from '../quest-rules.js';
import fs from 'node:fs';
import vm from 'node:vm';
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
test('day/week original missions and claimed IDs retain value; new missions gated by level',()=>{
 const g=state(),p=ensurePeriod(g,'day',now);p.claimed.push(0);p.base.plant=0;p.base.harvest=0;p.base.sell=0;
 for(const [kind,expected] of [['day',[[5,25],[5,40],[100,30]]],['week',[[35,150],[35,220],[700,180]]]]){
  const defs=periodDefinitions(kind,50);assert.equal(defs.length,22);assert.deepEqual(defs.slice(0,3).map(d=>[d.goal,d.reward]),expected);
  assert.equal(new Set(defs.map(d=>d.id)).size,defs.length);
 }
 assert.equal(claimPeriod(g,'day',0,10,now,p.id),false);assert.equal(claimPeriod(g,'day',1,10,now,p.id),true);
 assert.equal(claimPeriod(g,'day',1,10,now,p.id),false);assert.deepEqual(p.claimed,[0,1]);
 assert.equal(periodDefinitions('day',1).some(x=>x.id==='fruit'),false);assert.equal(periodDefinitions('day',5).some(x=>x.id==='fruit'),true);
});
test('first action after midnight counts; existing weekly baseline unchanged',()=>{
 const g=state(),oldDay=ensurePeriod(g,'day',now),oldWeek=ensurePeriod(g,'week',now);
 const next=(day+1)*86400000-25200000;
 recordStat(g,'till',1,next);
 const p=ensurePeriod(g,'day',next),w=ensurePeriod(g,'week',next);
 assert.notEqual(p.id,oldDay.id);assert.equal(p.base.till,undefined);assert.equal(p.claimed.length,0);
 assert.equal(periodProgress(g,p,periodDefinitions('day',1).find(d=>d.id==='till')),1);
 assert.equal(w,oldWeek);
 assert.equal(claimPeriod(g,'day',0,1,next,oldDay.id),false);
});
test('achievement legacy IDs and rewards preserved; 65 unique, level-gated milestones',()=>{
 assert.equal(ACHIEVEMENTS.length,65);assert.equal(new Set(ACHIEVEMENTS.map(d=>d.id)).size,65);
 assert.deepEqual(ACHIEVEMENTS.slice(0,6).map(d=>[d.id,d.goal,d.reward]),[[0,5,25],[1,5,40],[2,100,30],[3,2,20],[4,3,45],[5,1,20]]);
 const g=state();assert.equal(claimAchievement(g,0,50),false);
 g.plots=Array(18).fill(null);let d=ACHIEVEMENTS.find(x=>x.id==='plots:1');assert.equal(achievementProgress(g,d),18);
 assert.equal(claimAchievement(g,d.id,2),false);assert.equal(claimAchievement(g,d.id,3),true);
 assert.deepEqual(g.claimed,[0,3,d.id]);assert.equal(claimAchievement(g,d.id,3),false);
});
