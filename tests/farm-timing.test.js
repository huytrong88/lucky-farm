import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  HOUR_MS as H,FARM_WORK_MS,CHICK_GROWTH_MS,FARM_PRODUCT_HOURS,isChickenAdult,chickenModel,
  advanceAnimalProgress,animalProductionReady,animalProductDurationMs,animalProgressInfo,animalCareError,
} from '../farm-rules.js';

const base=10*H;
const animal=(overrides={})=>({last:base,food:base+24*H,water:base+24*H,age:0,progress:0,male:false,stored:false,...overrides});

test('all five production periods are two hours',()=>{
  assert.equal(FARM_WORK_MS,1000);
  assert.equal(CHICK_GROWTH_MS,2*H);
  assert.deepEqual(FARM_PRODUCT_HOURS,[2,2,2,2,2]);
  for(const k of [0,1,2,3,4])assert.equal(animalProductDurationMs(k),2*H);
});
test('chicken model matures at 2h; all three juvenile stages remain reachable',()=>{
  const p=animal();
  for(const [hours,model] of [[0,'farm-chick0'],[2/3,'farm-chick1'],[4/3,'farm-chick2'],[2,'farm-hen']]){
    p.age=hours*H;assert.equal(chickenModel(p),model);
  }
  assert.equal(chickenModel({...p,male:true}),'farm-rooster');
  assert.equal(isChickenAdult({...p,age:CHICK_GROWTH_MS-1}),false);
  assert.equal(isChickenAdult(p),true);
});
test('chicken matures in 2h then lays first egg after another 2h',()=>{
  const p=animal();
  advanceAnimalProgress(p,0,base+2*H-1);
  assert.equal(isChickenAdult(p),false);assert.equal(p.progress,0);assert.equal(animalProductionReady(p,0),false);
  advanceAnimalProgress(p,0,base+2*H);
  assert.equal(isChickenAdult(p),true);assert.equal(p.progress,0);
  advanceAnimalProgress(p,0,base+4*H-1);
  assert.equal(animalProductionReady(p,0),false);
  advanceAnimalProgress(p,0,base+4*H);
  assert.equal(animalProductionReady(p,0),true);
  assert.deepEqual(animalProgressInfo(p,0),{chick:false,fraction:1,remaining:0});
  // Existing harvest resets only the collected product's progress.
  p.progress=0;advanceAnimalProgress(p,0,base+6*H-1);
  assert.equal(animalProductionReady(p,0),false);
  advanceAnimalProgress(p,0,base+6*H);assert.equal(animalProductionReady(p,0),true);
});
test('offline elapsed time crosses the maturity threshold without double counting',()=>{
  const p=animal({age:H});
  advanceAnimalProgress(p,0,base+2*H);
  assert.equal(p.age,2*H);assert.equal(p.progress,H);
  advanceAnimalProgress(p,0,base+2*H);
  assert.equal(p.progress,H);assert.equal(animalProductionReady(p,0),false);
  advanceAnimalProgress(p,0,base+3*H);assert.equal(animalProductionReady(p,0),true);
});
test('milk, wool, duck eggs and honey ready exactly after 2h',()=>{
  for(const k of [1,2,3,4]){
    const p=animal(),duration=animalProductDurationMs(k);
    advanceAnimalProgress(p,k,base+duration-1);assert.equal(animalProductionReady(p,k),false);
    advanceAnimalProgress(p,k,base+duration);assert.equal(animalProductionReady(p,k),true);
  }
});
test('food, water, storage and rooster behavior remain intact',()=>{
  let p=animal({food:base+H});advanceAnimalProgress(p,0,base+4*H);
  assert.equal(p.age,H);assert.equal(p.progress,0);
  p=animal({water:base+H});advanceAnimalProgress(p,1,base+3*H);assert.equal(p.progress,H);
  p=animal({water:0});advanceAnimalProgress(p,3,base+2*H);assert.equal(animalProductionReady(p,3),true);
  p=animal({food:0,water:0});advanceAnimalProgress(p,4,base+2*H);assert.equal(animalProductionReady(p,4),true);
  p=animal({stored:true});const previous=structuredClone(p);advanceAnimalProgress(p,0,base+4*H);assert.deepEqual(p,previous);
  p=animal({male:true});advanceAnimalProgress(p,0,base+H);
  assert.match(animalCareError(p,0,3,1,base+H,false),/chưa trưởng thành/);
  advanceAnimalProgress(p,0,base+2*H);
  assert.equal(animalProductionReady(p,0),false);assert.equal(p.progress,0);
  assert.match(animalCareError(p,0,3,1,base+2*H,false),/Gà trống/);
});
test('old saves preserve age, completed products, food and water and display ready',()=>{
  const old=animal({age:12*H,progress:3*H,home:-1000020,custom:'keep'});
  const original=structuredClone(old);
  const p=JSON.parse(JSON.stringify(old));
  advanceAnimalProgress(p,0,base+H);
  assert.equal(p.age,original.age);assert.equal(p.progress,original.progress);
  assert.equal(p.food,original.food);assert.equal(p.water,original.water);
  assert.equal(p.home,original.home);assert.equal(p.custom,'keep');
  assert.equal(animalProductionReady(p,0),true);
  assert.deepEqual(animalProgressInfo(p,0),{chick:false,fraction:1,remaining:0});
  const oldChick=animal({age:5*H});assert.equal(chickenModel(oldChick),'farm-hen');
  assert.equal(oldChick.progress,0);
  const oldMilk=animal({progress:4*H});advanceAnimalProgress(oldMilk,1,base);assert.equal(oldMilk.progress,4*H);assert.equal(animalProductionReady(oldMilk,1),true);
  const oldWool=animal({progress:5*H});advanceAnimalProgress(oldWool,2,base);assert.equal(oldWool.progress,5*H);assert.equal(animalProductionReady(oldWool,2),true);
});
test('real game updateWork uses one second for each action after arrival and commits once',()=>{
  const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
  const code=html.slice(html.indexOf('function updateWork(){'),html.indexOf('\nfunction bindQuickDrag'));
  for(const kind of ['till','seed','water','spray','fertilize','harvest','feed']){
    for(const object of (kind==='feed'?[true]:['water','harvest'].includes(kind)?[false,true]:[false])){
      let time=100,completed=0;
      const job={kind,start:0,...(object?{object:8,done:()=>completed++}:{k:0})};
      const particle={visible:false,position:{set(){}},children:[]};
      const ctx=vm.createContext({farmJob:job,game:{positions:{8:{x:0,z:0,stored:false}}},beds:[{x:0,z:0,soil:{visible:true}}],
        destination:{x:1.4,z:1.4,set(x,y,z){this.x=x;this.z=z}},
        farmer:{position:{x:0,z:0},rotation:{}},workParticles:particle,
        particleMat:{color:{setHex(){}}},performance:{now:()=>time},FARM_WORK_MS,
        clearWorkPose(){},workPose(){},refreshQuick(){},plotError(){return null},plotWarning(){},applyPlot(){completed++}});
      vm.runInContext(code,ctx);
      const update=()=>vm.runInContext('updateWork()',ctx);
      update();assert.equal(job.start,0,'not started before arrival');
      ctx.farmer.position={x:1.4,z:1.4};update();assert.equal(job.start,100);
      time=1099;update();assert.equal(completed,0,kind);
      time=1100;update();assert.equal(completed,1,kind);
      update();assert.equal(completed,1,kind);
    }
  }
});
