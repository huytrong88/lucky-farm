import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MODERN_VILLA_TYPE as type,MODERN_BUILDINGS,modernBuilding,VILLA_DEMO_KEY,isVillaDemo,villaDemoState} from '../modern-building-catalog.js';
import {constructionCount,restoreBuildingDefinitions,planConstructionPurchase} from '../construction-rules.js';
import {projectFarm} from '../friend-view-rules.js';
import {farmCapacity} from '../quest-rules.js';

test('villa bulk purchases preserve legacy positions/coins and road IDs; restore independent instances',()=>{
 const s=villaDemoState(1700000000000),before=structuredClone(s);
 s.roadIds=[16];s.roadTypes={16:0};s.decor.push(16);s.positions[16]={x:12,z:12,stored:false};const original=structuredClone(s);
 const def=MODERN_BUILDINGS[type],defs=Array.from({length:16},()=>({cost:20}));defs[type]=def;
 const result=planConstructionPurchase(s,{def,type,baseCount:16},3);
 assert.equal(result.error,undefined);assert.equal(result.state.coins,12000-2550);assert.deepEqual(s,original);
 assert.equal(defs.length,16);assert.deepEqual(result.state.roadIds,[16]);assert.deepEqual(result.state.positions[16],s.positions[16]);
 restoreBuildingDefinitions(JSON.parse(JSON.stringify(result.state)),defs,16);
 assert.equal(constructionCount(result.state,defs,16,type),5);
 assert.equal(new Set(result.state.decor).size,result.state.decor.length);
 assert.ok(result.ids.every(id=>result.state.positions[id].stored&&defs[id].buildingType===type));
 assert.deepEqual(result.state.plots,before.plots);
 assert.ok(planConstructionPurchase(s,{def,type:'__proto__',baseCount:16},1).error);
 assert.ok(planConstructionPurchase(s,{def,type,baseCount:16,road:true},1).error);
 assert.ok(planConstructionPurchase({...s,coins:0},{def,type,baseCount:16},1).error);
});
test('friend visits and achievements include only placed modern villas; no state edits',()=>{
 const s=villaDemoState(),before=structuredClone(s);
 const viz=projectFarm(s).objects.filter(x=>x.model===type);assert.equal(viz.length,1);assert.equal(viz[0].width,6);assert.deepEqual(s,before);
 const b=farmCapacity(s).buildings;s.positions[-(2**40)-1].stored=false;assert.equal(farmCapacity(s).buildings,b+1);
 assert.equal(modernBuilding('constructor'),null);assert.equal(modernBuilding('__proto__'),null);
});
test('demo route is explicit, data key distinct, GLB has valid format and exact header size',()=>{
 assert.ok(isVillaDemo('/villa-demo'));assert.ok(!isVillaDemo('/game-3d.html'));assert.notEqual(VILLA_DEMO_KEY,'lucky-farm-v6-alpha');
 const asset=readFileSync(new URL('../assets/modern-villa-v1.glb',import.meta.url));assert.equal(asset.toString('ascii',0,4),'glTF');assert.equal(asset.readUInt32LE(4),2);assert.equal(asset.readUInt32LE(8),asset.length);
});
