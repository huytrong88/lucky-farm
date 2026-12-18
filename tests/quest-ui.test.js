import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ACHIEVEMENTS,ACHIEVEMENT_TRACKS,achievementProgress,claimAchievement,visiblePeriodDefinitions,periodProgress,claimPeriod,ensurePeriod,periodId} from '../quest-rules.js';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
test('feed inventory uses the same quantity/detail/use action as supplies and does not consume before feeding',()=>{
 const code=section('function inventory(tab){','const layoutGrid=');
 const game={feedStock:[3,4,0,6]},farmKinds=[{name:'Gà',fh:6},{name:'Bò',fh:8},{name:'Cừu',fh:9},{name:'Vịt',fh:10}],menu={hidden:false};let rows,selected,refreshes=0;const notices=[];
 const ctx=vm.createContext({game,farmKinds,menu,invTabs:[],catalog:(t,tab,tabs,r)=>rows=r,setDragTool:i=>selected=i,refreshQuick:()=>refreshes++,notice:s=>notices.push(s)});
 vm.runInContext(code+"inventory('feed')",ctx);
 assert.equal(rows.length,3);assert.equal(rows[0].icon,'feed0');assert.match(rows[0].detail,/Số lượng: 3/);assert.equal(rows[0].actions[0][0],'Sử dụng');
 rows[1].actions[0][1]();assert.equal(selected,11);assert.equal(menu.hidden,true);assert.equal(refreshes,1);assert.deepEqual(game.feedStock,[3,4,0,6]);
 game.feedStock[1]=0;assert.equal(rows[1].actions[0][1](),'Hết thức ăn');assert.equal(refreshes,1);
});
test('achievement overview groups all old milestones and retains required level and individual reward actions',()=>{
 const game={coins:1000,xp:500,claimed:[0],stats:{plant:100,harvest:25},plots:Array(9).fill(null),land:{paid:0}};
 let rows,title,saves=0;const ctx=vm.createContext({game,level:()=>3,ACHIEVEMENTS,ACHIEVEMENT_TRACKS,achievementProgress,claimAchievement,showMenu:(t,r)=>{title=t;rows=r},questMenu(){},storageFailed:false,save:()=>saves++,notice(){}});
 vm.runInContext(section('function achievementMenu(){',"document.querySelector('#quests').onclick")+'achievementMenu()',ctx);
 assert.equal(rows.length,14);assert.match(title,/Thành tựu nông trại/);
 const plant=rows.find(r=>r.name==='Gieo trồng');assert.match(plant.detail,/1\/6 mốc đã nhận/);plant.run();
 assert.equal(rows.length,7);assert.match(title,/Gieo trồng/);
 assert.equal(rows[1].label,'Đã nhận');assert.equal(rows[1].disabled,true);assert.match(rows[2].detail,/Lv\.3/);assert.equal(rows[2].label,'Nhận thưởng');
 assert.equal(rows[3].label,'Mở khóa Lv.8');assert.equal(rows[3].disabled,true);const next=ACHIEVEMENTS.find(d=>d.id==='plant:1');rows[2].run();
 assert.equal(game.coins,1000+next.reward);assert.deepEqual(game.claimed,[0,'plant:1']);assert.equal(saves,1);assert.equal(rows[2].label,'Đã nhận');
});
test('existing legacy-ready rewards never appear; mission screen shows only the compact plan',()=>{
 const now=Date.UTC(2026,11,18,1),g={stats:{plant:150,harvest:100,sell:10000,product:40,order:30,fruit:20},periods:{day:{id:periodId('day',now),base:{},claimed:[0],missionV2:{level:20,legacyReady:[1,'harvest-2']}}},coins:10,xp:20};
 const p=ensurePeriod(g,'day',now,20);let rows,title,saves=0;
 const ctx=vm.createContext({game:g,level:()=>20,periodQuest:()=>p,visiblePeriodDefinitions,periodProgress,claimPeriod,Date:{now:()=>now},showMenu:(t,r)=>{title=t;rows=r},questMenu(){},storageFailed:false,save:()=>saves++,notice(){}});
 vm.runInContext(section('function periodMenu(kind){','function orderMenu(){')+"periodMenu('day')",ctx);
 assert.equal(rows.length,4);assert.equal(rows.filter(r=>r.card).length,3);
 assert.ok(!rows.some(r=>/kỳ cũ/i.test(r.label)));assert.equal(rows.find(r=>r.name==='Gieo trồng đúng vụ'),undefined);
 const harvest=rows.find(r=>r.name==='Thu hoạch mùa vụ');assert.equal(harvest.label,'Nhận thưởng');harvest.run();assert.equal(saves,1);assert.ok(g.coins>10);
 assert.equal(rows.find(r=>r.name==='Thu hoạch mùa vụ').label,'Đã nhận thưởng kỳ này');
 assert.doesNotMatch(html,/legacyPeriodMenu|Thưởng kỳ cũ chưa nhận/);
});

test('when all current-period categories were paid in the old system, no old reward cards are shown',()=>{
 const now=Date.UTC(2026,11,18,1),g={stats:{plant:150,harvest:100,order:30,product:30,fruit:20},periods:{day:{id:periodId('day',now),base:{},claimed:[0,1,'orders','products','fruit']}},coins:10,xp:20};
 const p=ensurePeriod(g,'day',now,20),before=structuredClone(g);let rows,empty;
 const ctx=vm.createContext({game:g,level:()=>20,periodQuest:()=>p,visiblePeriodDefinitions,periodProgress,claimPeriod,Date:{now:()=>now},showMenu:(t,r)=>rows=r,questMenu(){},menu:{querySelector:()=>({append:e=>empty=e})},document:{createElement:()=>({})}});
 vm.runInContext(section('function periodMenu(kind){','function orderMenu(){')+"periodMenu('day')",ctx);
 assert.equal(rows.length,1);assert.equal(rows[0].label,'‹ Quay lại');assert.match(empty.textContent,/kỳ tiếp theo/);assert.deepEqual(g,before);
});
