import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as rules from '../tractor-rules.js';
const {TRACTOR_MODEL,TRACTOR_WORK_MS,tractorCell,tractorPlotQueue,tractorEligible,tractorBlockedBox,tractorRoute,nearestTractorTarget,tractorWorkReady,completeTractorPlot}=rules;

const land=(w,h)=>new Set(Array.from({length:w*h},(_,i)=>i%w+','+Math.floor(i/w)));
const state=()=>({plots:[null,null,{type:0,at:123},null,null,null],tilled:{3:true},layout:{'plot-4':{stored:true}},coins:5829,xp:6178,stock:[2,3,4,5,6],positions:{5:{x:1.5,z:1.5,angle:.8,stored:false}},decor:[5]});
const bedsFor=()=>Array.from({length:6},(_,k)=>({x:k*3+4.5,z:1.5,soil:{visible:k!==4}}));
test('only visible empty untilled plots are eligible; manual task is reserved',()=>{
 const s=state(),beds=bedsFor();
 assert.deepEqual(tractorPlotQueue(s,beds),[0,1,5]);
 assert.deepEqual(tractorPlotQueue(s,beds,1),[0,5]);
 assert.equal(tractorEligible(s,beds,-1),false);
 assert.equal(tractorEligible(s,beds,6),false);
 beds[0].soil.visible=false;assert.deepEqual(tractorPlotQueue(s,beds),[1,5]);
});
test('route stays on owned cells and avoids buildings and planted fields',()=>{
 const owned=land(4,3),blocked=new Set(['1,0','1,1']);
 const begin={x:1.5,z:1.5},end={x:10.5,z:1.5};
 const route=tractorRoute(owned,blocked,begin,end);
 assert.ok(route.length>3);
 for(const p of route){assert.ok(owned.has(tractorCell(p.x,p.z)));assert.ok(!blocked.has(tractorCell(p.x,p.z)))}
 assert.deepEqual(route.at(-1),end);
 blocked.add('1,2');assert.equal(tractorRoute(owned,blocked,begin,end),null);
});
test('obstacle bounding boxes reserve only blocked cells with clearance',()=>{
 const b=new Set();
 tractorBlockedBox(b,{min:{x:3.15,z:.15},max:{x:5.85,z:2.85}});
 assert.ok(b.has('1,0'));assert.ok(!b.has('0,0'));assert.ok(!b.has('2,0'));
});
test('nearest reachable target is chosen; unreachable fields are not modified',()=>{
 const owned=land(4,3),start={x:1.5,z:1.5},blocked=new Set(['1,0','1,1','1,2']);
 const result=nearestTractorTarget(owned,blocked,start,[{k:0,x:10.5,z:1.5},{k:1,x:1.5,z:7.5},{k:2,x:1.5,z:4.5}]);
 assert.equal(result.k,2);assert.deepEqual(result.route.at(-1),{x:1.5,z:4.5});
 assert.equal(nearestTractorTarget(owned,blocked,start,[{k:0,x:10.5,z:1.5}]),null);
});
test('one second work time and completion revalidation; do not touch coins or crops',()=>{
 assert.equal(TRACTOR_WORK_MS,1000);assert.equal(tractorWorkReady(100,1099),false);assert.equal(tractorWorkReady(100,1100),true);
 const s=state(),beds=bedsFor(),orig=structuredClone(s);let saved=0;
 const apply=k=>{s.tilled[k]=true;saved++};
 assert.equal(completeTractorPlot(s,beds,0,null,apply),true);assert.equal(saved,1);
 for(const k of [0,2,3,4])assert.equal(completeTractorPlot(s,beds,k,null,apply),false);
 assert.equal(completeTractorPlot(s,beds,5,5,apply),false);
 assert.equal(saved,1);assert.deepEqual(s,{...orig,tilled:{...orig.tilled,0:true}});
});

const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function isTractorObject('),html.indexOf('function act(k)'));
function fixture({id=5,blocked=[],manualPlot=null}={}){
 const game={plots:[null,null,{type:0,at:123},null],tilled:{},layout:{},coins:5829,xp:6178,stock:[2,3,4,5,6],positions:{[id]:{x:1.5,z:1.5,angle:.8,stored:false}},decor:[id]};
 const beds=[{x:4.5,z:1.5,soil:{visible:true}},{x:7.5,z:1.5,soil:{visible:true}},{x:7.5,z:4.5,soil:{visible:true}},{x:4.5,z:4.5,soil:{visible:true}}];
 const home={visible:true,parent:true,userData:{decorId:id},position:{x:1.5,z:1.5},rotation:{y:.8}};
 const notices=[],saves=[];let time=100;
 const hud={hidden:true,querySelector:sel=>sel==='strong'?label:btn},label={textContent:''},btn={disabled:false};
 const decoration={model:TRACTOR_MODEL};const placed=new Map([[id,home]]);
 const ctx=vm.createContext({...rules,tractorJob:null,game,beds,placed,decor:{[id]:decoration},layoutObjects:new Map(),
   farmJob:manualPlot===null?null:{k:manualPlot},storageFailed:false,sessionMismatch:false,journal:null,dragObject:null,editing:null,landDraft:null,plotPlacement:false,
   menu:{hidden:false},document:{querySelector:()=>hud},scene:{remove(){}},selectables:[],performance:{now:()=>time},
   ownedCells:()=>land(4,3),notice:v=>notices.push(v),closeObjectPopup(){},closeStatus(){},
   applyPlot(k,mode){assert.equal(mode.tillMode,true);assert.equal(game.plots[k],null);game.tilled[k]=true;saves.push(structuredClone(game));},
   makeMockVisual:()=>({position:{x:1.5,y:0,z:1.5},rotation:{y:.8},traverse(){}}),
   makeMockDust:()=>({g:{visible:false,position:{set(){}},children:[]},geo:{dispose(){}},material:{dispose(){}}}),
   blocked:new Set(blocked),home});
 vm.runInContext(code+'\nmakeTractorVisual=makeMockVisual;makeTractorDust=makeMockDust;tractorStaticObstacles=()=>blocked;',ctx);
 const run=s=>vm.runInContext(s,ctx);const start=()=>run('startTractor(home)');const tick=(ms=100)=>{time+=ms;run('updateTractor()')};
 const until=(pred,limit=500)=>{for(let i=0;i<limit;i++){if(pred())return;tick()}assert.fail('tractor job did not reach expected state')};
 return {game,beds,home,ctx,run,start,tick,until,saves,notices,hud,get time(){return time}};
}
test('real game tractor adapter starts with legacy and new building IDs, returns to its original spot',()=>{
 for(const id of [5,-(2**40)]){
  const f=fixture({id,manualPlot:3}),before=structuredClone(f.game);
  f.start();assert.equal(f.home.visible,false);assert.equal(f.ctx.tractorJob.total,2);assert.equal(f.hud.hidden,false);
  f.until(()=>f.ctx.tractorJob?.phase==='work');
  const initialWorkStart=f.ctx.tractorJob.workStart;
  f.tick(999);assert.equal(f.saves.length,0);
  f.tick(1);assert.equal(f.saves.length,1);assert.ok(f.time-initialWorkStart>=1000);
  f.until(()=>f.ctx.tractorJob===null);
  assert.equal(f.saves.length,2);assert.deepEqual(f.game,{...before,tilled:{0:true,1:true}});
  assert.equal(f.home.visible,true);assert.equal(f.hud.hidden,true);assert.ok(f.notices.at(-1).includes('2/2'));
 }
});
test('stop during work saves no partial plot; completed plots remain after restart',()=>{
 const f=fixture();f.start();f.until(()=>f.saves.length===1);const done=structuredClone(f.game);
 f.until(()=>f.ctx.tractorJob?.phase==='work');f.run('stopTractor()');
 f.until(()=>f.ctx.tractorJob===null);assert.deepEqual(f.game,done);assert.equal(f.home.visible,true);
 f.start();assert.equal(f.ctx.tractorJob.total,2);f.until(()=>f.ctx.tractorJob===null);
 assert.equal(Object.keys(f.game.tilled).length,3);assert.equal(f.saves.length,3);
});
test('invalidated or blocked fields are skipped; storage error safely cancels',()=>{
 const f=fixture();f.start();f.until(()=>f.ctx.tractorJob?.phase==='work');
 const target=f.ctx.tractorJob.target;f.game.plots[target]={type:2,at:456};f.tick(1500);
 assert.equal(f.saves.length,0);assert.equal(f.game.tilled[target],undefined);assert.equal(f.game.plots[target].type,2);
 f.ctx.storageFailed=true;f.tick();assert.equal(f.ctx.tractorJob,null);assert.equal(f.home.visible,true);
 const g=fixture({blocked:['1,0','1,1','1,2']});g.start();g.until(()=>g.ctx.tractorJob===null);
 assert.equal(g.saves.length,0);assert.ok(g.notices.at(-1).includes('3 ô chưa có đường đi'));
});
