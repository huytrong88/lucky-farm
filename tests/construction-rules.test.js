import test from 'node:test';
import assert from 'node:assert/strict';
import {bulkPrice,constructionType,constructionCount,restoreBuildingDefinitions,planConstructionPurchase} from '../construction-rules.js';

const defs=()=>[
  {name:'Nhà kính',model:'greenhouse',cost:180,x:18,z:0},
  {name:'Chuồng bò',model:'greenhouse',cost:160,x:18,z:3},
  {name:'Hàng rào',model:'fence',cost:15,x:18,z:6},
];
const fixture=()=>({coins:5829,xp:6178,decor:[0,1,3,-1,-1000001],
  positions:{0:{x:4,z:6,angle:Math.PI/2,stored:false},1:{x:3,z:8,angle:0,stored:true},3:{x:0,z:0,stored:false},'-1':{stored:true},'-1000001':{stored:false}},
  stats:{decor:5,plant:17},roadIds:[3],roadTypes:{3:0},orchardIds:{'-1':0},farmIds:{'-1000001':1},
  stock:[2,3,0,0,0],plots:Array(9).fill(null),giftNet:50,layout:{},custom:{keep:true}});
const buy=(s,d,n=1,type=0)=>planConstructionPurchase(s,{def:d[type],baseCount:d.length,type},n);

test('multiple purchases of an already owned building preserve legacy data',()=>{
  const state=fixture(),d=defs(),before=structuredClone(state);
  const a=buy(state,d,4);assert.equal(a.error,undefined);assert.deepEqual(state,before);
  assert.equal(a.total,720);assert.equal(a.state.coins,5109);assert.equal(a.state.xp,6218);assert.equal(a.state.stats.decor,9);
  assert.deepEqual(a.state.positions[0],before.positions[0]);assert.deepEqual(a.state.positions[1],before.positions[1]);
  for(const field of ['roadIds','roadTypes','orchardIds','farmIds','stock','plots','giftNet','layout','custom'])assert.deepEqual(a.state[field],before[field]);
  for(const id of a.ids)assert.deepEqual(a.state.positions[id],{x:18,z:0,angle:0,stored:true});
  restoreBuildingDefinitions(a.state,d,d.length);
  assert.equal(constructionCount(a.state,d,3,0),5);
  assert.equal(constructionCount(a.state,d,3,1),1);
});
test('new instances have distinct IDs and do not alter the catalogue or collide with other objects',()=>{
  const d=defs(),a=buy(fixture(),d,3),b=buy(a.state,d,2,1),c=buy(b.state,d,3);
  assert.equal(new Set(c.state.decor).size,c.state.decor.length);
  assert.equal(Object.keys(c.state.buildingIds).length,8);
  restoreBuildingDefinitions(c.state,d,3);assert.equal(d.length,3);
  assert.equal(constructionCount(c.state,d,3,0),7);assert.equal(constructionCount(c.state,d,3,1),3);
  const obstacle=c.ids[0];assert.notEqual(constructionType(obstacle,d,3),null);
  assert.equal(constructionType(3,d,3),null);
});
test('bulk discount is identical to other shop categories',()=>{
  const d=defs(),s=fixture(),a=buy(s,d,6);
  assert.equal(bulkPrice(5,180),900);assert.equal(a.total,1026);assert.equal(a.state.coins,s.coins-1026);
});
test('reload and independent place, rotate, return and sale keep other instances',()=>{
  const d=defs(),a=buy(fixture(),d,3),[first,second,third]=a.ids;
  const state=JSON.parse(JSON.stringify(a.state));const restored=defs();
  restoreBuildingDefinitions(state,restored,3);
  state.positions[first]={x:12,z:15,angle:Math.PI,stored:false};
  assert.equal(state.positions[second].stored,true);
  assert.equal(restored[first].name,'Nhà kính');
  state.positions[first].stored=true;
  state.decor=state.decor.filter(id=>id!==second);delete state.positions[second];delete state.buildingIds[second];
  const again=defs();restoreBuildingDefinitions(JSON.parse(JSON.stringify(state)),again,3);
  assert.equal(constructionCount(state,again,3,0),3);
  assert.equal(again[second],undefined);assert.equal(again[third].name,'Nhà kính');
  assert.equal(state.positions[0].stored,false);
});
test('road purchases can exceed 100 while preserving road and other existing IDs',()=>{
  const s=fixture(),d=defs(),a=planConstructionPurchase(s,{def:{cost:10},type:0,baseCount:3,road:true},101);
  assert.equal(a.error,undefined);assert.equal(a.total,959);assert.equal(a.state.roadIds.length,102);assert.equal(a.ids[0],4);
  assert.equal(a.state.xp,s.xp);assert.deepEqual(a.state.positions[3],s.positions[3]);
  const b=buy(a.state,d,1);assert.equal(new Set(b.state.decor).size,b.state.decor.length);
});
test('reject invalid quantity, insufficient coins and oversized snapshots without mutation',()=>{
  const d=defs(),s=fixture(),snapshot=structuredClone(s);
  for(const qty of [0,-1,1.5,NaN,10000])assert.match(buy(s,d,qty).error,/Số lượng/);
  assert.match(buy(s,d,100).error,/Không đủ xu/);assert.deepEqual(s,snapshot);
  const large={...s,coins:1e8,extra:'x'.repeat(339900)},prior=structuredClone(large);
  assert.match(buy(large,d,100).error,/Kho dữ liệu gần đầy/);assert.deepEqual(large,prior);
});
