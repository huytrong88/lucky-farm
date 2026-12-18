import test from 'node:test';
import assert from 'node:assert/strict';
import {farmDayAt,periodId,ensurePeriod,recordStat,periodDefinitions,periodProgress,periodClaimStatus,claimPeriod,ACHIEVEMENTS,farmCapacity,xpForLevel,achievementProgress,claimAchievement,dailyOrders,doneOrders,canDeliver,deliverOrder} from '../quest-rules.js';
import fs from 'node:fs';
import vm from 'node:vm';
import {plotQuota} from '../plot-rules.js';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const crops=vm.runInNewContext(html.slice(html.indexOf('const crops='),html.indexOf('const fresh='))+'crops').slice(0,9);
const unlock=vm.runInNewContext(html.slice(html.indexOf('const unlock='),html.indexOf('game.layout=game.layout||{}'))+'unlock');
const fruit=vm.runInNewContext(html.slice(html.indexOf('const orchard='),html.indexOf('game.orchardIds='))+'orchard');
const farm=vm.runInNewContext(html.slice(html.indexOf('const farmKinds='),html.indexOf('farmKinds[3].home='))+'farmKinds',{FARM_PRODUCT_HOURS:[2,2,2,2,2]}).slice(0,5);
const now=Date.UTC(2026,11,17,1),day=farmDayAt(now),H=3600000;
const state=()=>({coins:1000,xp:123,stock:Array(9).fill(100),farmStock:Array(5).fill(100),fruitStock:Array(5).fill(100),plots:Array(9).fill(null),stats:{plant:10,harvest:10,sell:500,feed:5,product:6,decor:2},claimed:[0,3],orders:{day,done:[0,3]},land:{paid:0}});
const orders=level=>dailyOrders(day,level,crops,unlock,farm,fruit);
test('five unique order bundles visible at all levels, with valid unlocks and original rewards',()=>{
 const ids=['basket-basic','basket-mixed','basket-breakfast','basket-orchard','basket-farm'];
 for(let lv=1;lv<=50;lv++){
  const all=orders(lv);assert.deepEqual(all.map(d=>d.id),ids);
  assert.deepEqual(all.map(d=>d.lv),[1,3,4,7,8]);
  for(const d of all){assert.equal(d.reward,Math.ceil(d.items.reduce((sum,a)=>sum+a.price*a.n,0)*1.25));for(const a of d.items){const required=a.stock==='stock'?unlock[a.i]:a.stock==='farmStock'?farm[a.i].lv:fruit[a.i].lv;assert.ok(required<=d.lv);if(a.stock==='stock')assert.ok(a.i<9)}}
 }
 assert.deepEqual(orders(50).map(d=>d.items.map(a=>[a.stock,a.i,a.n])),[[['stock',0,2+day%3],['stock',3,2],['stock',4,3]],[['stock',1,3],['stock',2,3],['stock',3,2]],[['stock',4,5],['farmStock',0,2],['farmStock',1,1]],[['fruitStock',0,2],['fruitStock',1,2]],[['stock',6,3],['farmStock',4,2],['fruitStock',0,2]]]);
});
test('orders are stable throughout day and vary across days',()=>{
 assert.deepEqual(orders(10),dailyOrders(day,10,crops,unlock,farm,fruit));
 assert.notEqual(orders(10)[0].items[0].n,dailyOrders(day+1,10,crops,unlock,farm,fruit)[0].items[0].n);
});
test('mixed order delivered once, exact items and rewards; legacy completed order not paid again',()=>{
 const g=state(),d=orders(10).find(x=>x.id==='basket-breakfast'),old=structuredClone(g);
 assert.equal(deliverOrder(g,{...d,id:0},day,10,now),false);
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
test('exactly eight daily and six weekly distinct work categories, fixed difficulty and capped rewards',()=>{
 for(let lv=1;lv<=50;lv++)for(const kind of ['day','week']){
  const g=state(),p=ensurePeriod(g,kind,now,lv),defs=periodDefinitions(kind,lv,p);
  const keys=kind==='day'?['plant','harvest','till','water','feed','order','product','fruit']:['plant','harvest','till','order','product','fruit'];
  assert.deepEqual(defs.map(d=>d.key),keys);
  assert.ok(defs.reduce((n,d)=>n+d.reward,0)<=(kind==='day'?310:1250));
  assert.deepEqual(defs,periodDefinitions(kind,lv+10,p));
  assert.ok(defs.find(d=>d.key==='order').goal<=(kind==='day'?5:35));
 }
});
test('locked mission and order cannot pay even when progress or stock meets goal',()=>{
 const g=state(),p=ensurePeriod(g,'day',now,1),d=periodDefinitions('day',1,p).find(d=>d.key==='fruit');g.stats.fruit=100;
 const before=structuredClone(g);assert.equal(claimPeriod(g,'day',d.id,1,now,p.id),false);assert.equal(deliverOrder(g,orders(1)[2],day,1,now),false);assert.deepEqual(g,before);
 assert.equal(claimPeriod(g,'day',d.id,5,now,p.id),true);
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
const eligible=()=>({...state(),xp:xpForLevel(5),plots:Array(18).fill(null),layout:{},land:{cells:Array.from({length:110},(_,i)=>i%10+','+Math.floor(i/10))},decor:[-1,3,-2000001],positions:{'-1':{stored:false},3:{stored:false},'-2000001':{stored:false}},orchardIds:{'-1':0},buildingIds:{'-2000001':9},claimed:[0,3,'plots:1']});
test('exactly ten named ranks every five levels, each with all five attainable increasing targets',()=>{
 assert.equal(ACHIEVEMENTS.length,10);assert.equal(new Set(ACHIEVEMENTS.map(d=>d.id)).size,10);assert.equal(new Set(ACHIEVEMENTS.map(d=>d.name)).size,10);
 const tiers=vm.runInNewContext(html.slice(html.indexOf('const landTiers='),html.indexOf(';function landQuota'))+';landTiers');
 const xpInfo=vm.runInNewContext(html.slice(html.indexOf('const xpSteps='),html.indexOf('if(!game.balanceV2)'))+'xpInfo');
 for(let i=0;i<10;i++){const d=ACHIEVEMENTS[i];assert.equal(d.lv,(i+1)*5);assert.equal(d.id,'farm-rank:'+d.lv);assert.equal(xpInfo(d.requirements.xp).l,d.lv);assert.equal(xpInfo(d.requirements.xp-1).l,d.lv-1);
 assert.deepEqual(Object.keys(d.requirements),['xp','plots','land','trees','buildings']);assert.ok(d.requirements.plots<=plotQuota(d.lv));assert.ok(d.requirements.land<=100+tiers.filter(t=>t[0]<=d.lv).reduce((sum,t)=>sum+t[1],0));if(i)for(const k of Object.keys(d.requirements))assert.ok(d.requirements[k]>ACHIEVEMENTS[i-1].requirements[k]);}
});
test('capacity counts only placed unique orchard and functional building items, not inventory, roads, fences or duplicate cells',()=>{
 const g=eligible();g.layout['plot-0']={stored:true};g.land.cells.push(g.land.cells[0],'invalid');
 g.decor.push(-1,-2,-3,-4,13,5,-1000001,-1000002,-2000002);
 Object.assign(g.positions,{'-2':{stored:true},'-3':{stored:false},'-4':{stored:false},13:{stored:false},5:{stored:false},'-1000001':{stored:false},'-1000002':{stored:false},'-2000002':{stored:true}});
 Object.assign(g.orchardIds,{'-2':1});g.roadIds=[-3];g.roadTypes={'-3':0};g.buildingIds['-4']=10;g.roadTypes['-4']=1;g.buildingIds['-2000002']=6;g.farmIds={'-1000001':5,'-1000002':0};
 assert.deepEqual(farmCapacity(g),{xp:xpForLevel(5),plots:17,land:110,trees:1,buildings:3});
 assert.equal(farmCapacity({...g,land:{left:-15,right:15,top:-15,bottom:18}}).land,110);assert.equal(farmCapacity({...g,land:{}}).land,100);
});
test('all five criteria independently required, old IDs not payable, new rank paid only once',()=>{
 const d=ACHIEVEMENTS[0],deficits=[g=>g.xp--,g=>g.layout['plot-0']={stored:true},g=>g.land.cells.pop(),g=>g.positions[-1].stored=true,g=>g.positions[3].stored=true];
 for(const deficit of deficits){const g=eligible();deficit(g);const before=structuredClone(g),progress=achievementProgress(g,d);assert.equal(progress.met,4);assert.equal(progress.ready,false);assert.equal(claimAchievement(g,d.id,5),false);assert.deepEqual(g,before)}
 const g=eligible(),before=structuredClone(g);assert.equal(achievementProgress(g,d).met,5);assert.equal(claimAchievement(g,d.id,4),false);
 for(const id of [0,'plots:1','harvest:3'])assert.equal(claimAchievement(g,id,50),false);
 assert.deepEqual(g,before);assert.equal(claimAchievement(g,d.id,5),true);assert.deepEqual(g.claimed,[...before.claimed,d.id]);assert.equal(g.xp,before.xp+d.xp);assert.equal(g.coins,before.coins+d.reward);assert.equal(claimAchievement(g,d.id,50),false);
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
 const before=structuredClone(g),defs=periodDefinitions('day',5,p);assert.equal(defs.length,8);assert.ok(defs.every(d=>d.id.startsWith('v2:')));
 assert.equal(defs.filter(d=>periodClaimStatus(p,d)==='claimed').length,3);assert.deepEqual(g,before);assert.equal(claimPeriod(g,'day','v2:plant',5,now,p.id),false);
 const q=ensurePeriod(g,'day',now+24*H,5);assert.equal(periodDefinitions('day',5,q).length,8);assert.ok(periodDefinitions('day',5,q).every(d=>periodClaimStatus(q,d)==='open'));
});
