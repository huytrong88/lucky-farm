import test from 'node:test';
import assert from 'node:assert/strict';
import {PLOT_PRICE,plotQuota,plotQuote,affordablePlots,planPlotPurchase,validPlotCount,hasVariablePlots,plotRead,plotWrite,plotStorageKey,releaseStorageKey} from '../plot-rules.js';
import {storedPlotIds} from '../farm-rules.js';
import {reconcile} from '../sync-core.js';
const original=()=>({coins:100000,xp:1234,plots:[{type:1,at:123},...Array(8).fill(null)],layout:{'plot-0':{x:1.5,z:7.5,angle:1,stored:false}},stock:[1,2,3,4,5],decor:[42],positions:{42:{x:10,z:12}},giftNet:-200});
test('fixed 40 xu at all levels, including beyond former 117 plot quota',()=>{
 assert.equal(PLOT_PRICE,40);for(const l of [1,3,50,100]){assert.equal(plotQuota(l),Infinity);assert.equal(plotQuote(9,l,9),360);assert.equal(plotQuote(117,l,500),20000);}
 assert.equal(plotQuote(9,1,11),440);assert.equal(affordablePlots(9,1,39),0);assert.equal(affordablePlots(9,1,100),2);
});
test('new plots stored, stable IDs, original game unchanged',()=>{
  const game=original(),before=structuredClone(game),plan=planPlotPurchase(game,5,11);
  assert.equal(plan.cost,440);assert.equal(plan.state.coins,before.coins-440);
  assert.deepEqual(game,before);assert.deepEqual(plan.state.plots.slice(0,9),before.plots);
  assert.deepEqual(plan.state.layout['plot-0'],before.layout['plot-0']);
  for(const k of ['xp','stock','decor','positions','giftNet'])assert.deepEqual(plan.state[k],before[k]);
  assert.deepEqual(storedPlotIds(plan.state.plots,plan.state.layout),plan.ids);
  assert.equal(plan.ids.length,11);assert.equal(plan.ids[0],9);assert.equal(plan.ids.at(-1),19);
  const loaded=JSON.parse(JSON.stringify(plan.state));assert.equal(validPlotCount(loaded),true);
  loaded.layout['plot-9']={x:4.5,z:1.5,angle:0,stored:false};
  assert.equal(storedPlotIds(loaded.plots,loaded.layout).length,10);
  const more=planPlotPurchase(loaded,5,7);assert.equal(more.state.plots.length,27);assert.deepEqual(more.state.layout['plot-9'],loaded.layout['plot-9']);assert.equal(more.state.coins,99280);
});
test('invalid quantities, insufficient funds, duplicate IDs, and limits leave data alone',()=>{
  const game=original(),before=structuredClone(game);
  for(const n of [-1,0,1.5,NaN,Infinity,1000000000])assert.ok(planPlotPurchase(game,3,n).error);
  assert.ok(planPlotPurchase({...game,coins:39},3,1).error);
  assert.ok(planPlotPurchase({...game,layout:{...game.layout,'plot-9':{stored:false}}},3,1).error);
  assert.equal(planPlotPurchase({...game,plots:Array(117).fill(null)},1,10).state.plots.length,127);
  assert.equal(planPlotPurchase({...game,coins:1e10},1,500000).error,'Kho dữ liệu đã gần đầy');
  assert.deepEqual(game,before);
});
test('legacy plot states accepted and arbitrary sizes require explicit schema',()=>{
  for(let n=9;n<=117;n+=9)assert.equal(validPlotCount({plots:Array(n).fill(null)}),true);
  assert.equal(validPlotCount({plots:Array(10).fill(null)}),false);
  for(let n=9;n<=117;n++)assert.equal(validPlotCount({plots:Array(n).fill(null),plotSlotsV2:true}),true);
  assert.equal(validPlotCount({plots:Array(118).fill(null),plotSlotsV2:true}),true);
  for(const n of [0,8])assert.equal(validPlotCount({plots:Array(n).fill(null),plotSlotsV2:true}),false);
});
test('versioned guest snapshot safe from previous client overwriting legacy key',()=>{
  const old=original(),next=planPlotPurchase(old,3,3).state;
  const storage=new Map([['farm',old]]),get=k=>storage.get(k)??null,put=(k,v)=>{storage.set(k,structuredClone(v));return true};
  assert.equal(plotWrite('farm',next,get,put,hasVariablePlots),true);
  assert.deepEqual(get('farm'),old);put('farm',{...old,coins:42});put(plotStorageKey('farm'),{...old,coins:43});
  assert.deepEqual(plotRead('farm',get,validPlotCount),next);
  assert.equal(plotWrite('farm',{...next,coins:5},get,()=>false,hasVariablePlots),false);
  assert.deepEqual(plotRead('farm',get,validPlotCount),next);
  // Explicit restore can use previous state without switching back to old client's key.
  plotWrite('farm',old,get,put,hasVariablePlots);assert.deepEqual(get(releaseStorageKey('farm')),old);
});
test('partial plot account journal remains separate, sync retains dirty local progress',()=>{
  const old=original(),next=planPlotPurchase(old,3,1).state;
  const j={state:next,rev:7,dirty:true,flight:null,conflict:false};
  const storage=new Map([['acct',{state:old,rev:7}]]),get=k=>storage.get(k)??null,put=(k,v)=>{storage.set(k,structuredClone(v));return true};
  plotWrite('acct',j,get,put,v=>hasVariablePlots(v.state));put('acct',{state:{...old,coins:1},rev:7});
  const loaded=plotRead('acct',get,v=>validPlotCount(v?.state));
  assert.deepEqual(loaded,j);
  assert.equal(reconcile(loaded,{state:old,rev:7},validPlotCount).state.plots.length,10);
  assert.equal(reconcile(loaded,{state:old,rev:8},validPlotCount).conflict,true);
  assert.equal(reconcile(null,{state:next,rev:8},validPlotCount).state.plots.length,10);
});
