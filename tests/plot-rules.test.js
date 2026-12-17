import test from 'node:test';
import assert from 'node:assert/strict';
import {PLOT_TIERS,plotQuota,plotQuote,affordablePlots,planPlotPurchase,validPlotCount,hasVariablePlots,plotRead,plotWrite,plotStorageKey} from '../plot-rules.js';
import {storedPlotIds} from '../farm-rules.js';
import {reconcile} from '../sync-core.js';
const original=()=>({coins:100000,xp:1234,plots:[{type:1,at:123},...Array(8).fill(null)],layout:{'plot-0':{x:1.5,z:7.5,angle:1,stored:false}},stock:[1,2,3,4,5],decor:[42],positions:{42:{x:10,z:12}},giftNet:-200});
test('original unlock limits and costs unchanged',()=>{
  assert.equal(plotQuota(1),9);assert.equal(plotQuota(3),18);assert.equal(plotQuota(5),27);assert.equal(plotQuota(50),117);
  for(let t=0;t<PLOT_TIERS.length;t++){
    const [lv,price]=PLOT_TIERS[t],owned=9+t*9;
    assert.equal(plotQuote(owned,lv,9),price);
    for(let split=1;split<9;split++)assert.equal(plotQuote(owned,lv,split)+plotQuote(owned+split,lv,9-split),price);
    assert.equal(plotQuote(owned,lv,10),Infinity);
  }
});
test('arbitrary quantities across tiers with exact original price',()=>{
  assert.equal(plotQuote(9,5,11),567);assert.equal(plotQuote(9,5,18),1500);
  let total=0;for(let i=9;i<27;i++)total+=plotQuote(i,5,1);assert.equal(total,1500);
  assert.equal(affordablePlots(9,3,33),0);assert.equal(affordablePlots(9,3,100),3);
});
test('new plots stored, stable IDs, original game unchanged',()=>{
  const game=original(),before=structuredClone(game),plan=planPlotPurchase(game,5,11);
  assert.equal(plan.cost,567);assert.equal(plan.state.coins,before.coins-567);
  assert.deepEqual(game,before);assert.deepEqual(plan.state.plots.slice(0,9),before.plots);
  assert.deepEqual(plan.state.layout['plot-0'],before.layout['plot-0']);
  for(const k of ['xp','stock','decor','positions','giftNet'])assert.deepEqual(plan.state[k],before[k]);
  assert.deepEqual(storedPlotIds(plan.state.plots,plan.state.layout),plan.ids);
  assert.equal(plan.ids.length,11);assert.equal(plan.ids[0],9);assert.equal(plan.ids.at(-1),19);
  const loaded=JSON.parse(JSON.stringify(plan.state));assert.equal(validPlotCount(loaded),true);
  loaded.layout['plot-9']={x:4.5,z:1.5,angle:0,stored:false};
  assert.equal(storedPlotIds(loaded.plots,loaded.layout).length,10);
  const more=planPlotPurchase(loaded,5,7);assert.equal(more.state.plots.length,27);assert.deepEqual(more.state.layout['plot-9'],loaded.layout['plot-9']);assert.equal(more.state.coins,98500);
});
test('invalid quantities, insufficient funds, duplicate IDs, and limits leave data alone',()=>{
  const game=original(),before=structuredClone(game);
  for(const n of [-1,0,1.5,NaN,Infinity,10,100])assert.ok(planPlotPurchase(game,3,n).error);
  assert.ok(planPlotPurchase({...game,coins:33},3,1).error);
  assert.ok(planPlotPurchase({...game,layout:{...game.layout,'plot-9':{stored:false}}},3,1).error);
  assert.ok(planPlotPurchase({...game,plots:Array(117).fill(null)},50,1).error);
  assert.deepEqual(game,before);
});
test('legacy plot states accepted and arbitrary sizes require explicit schema',()=>{
  for(let n=9;n<=117;n+=9)assert.equal(validPlotCount({plots:Array(n).fill(null)}),true);
  assert.equal(validPlotCount({plots:Array(10).fill(null)}),false);
  for(let n=9;n<=117;n++)assert.equal(validPlotCount({plots:Array(n).fill(null),plotSlotsV2:true}),true);
  for(const n of [0,8,118])assert.equal(validPlotCount({plots:Array(n).fill(null),plotSlotsV2:true}),false);
});
test('versioned guest snapshot safe from previous client overwriting legacy key',()=>{
  const old=original(),next=planPlotPurchase(old,3,3).state;
  const storage=new Map([['farm',old]]),get=k=>storage.get(k)??null,put=(k,v)=>{storage.set(k,structuredClone(v));return true};
  assert.equal(plotWrite('farm',next,get,put,hasVariablePlots),true);
  assert.deepEqual(get('farm'),old);put('farm',{...old,coins:42});
  assert.deepEqual(plotRead('farm',get,validPlotCount),next);
  assert.equal(plotWrite('farm',{...next,coins:5},get,()=>false,hasVariablePlots),false);
  assert.deepEqual(plotRead('farm',get,validPlotCount),next);
  // Explicit restore can use previous state without switching back to old client's key.
  plotWrite('farm',old,get,put,hasVariablePlots);assert.deepEqual(get(plotStorageKey('farm')),old);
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
