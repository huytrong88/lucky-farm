import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASE_CITY_CATALOG,MODERN_BUILDINGS,modernBuilding,cityDemoState,cityStreetOverlap,isCityDemo,CITY_DEMO_KEY,VILLA_DEMO_KEY} from '../modern-building-catalog.js';
import {planConstructionPurchase,restoreBuildingDefinitions,constructionCount} from '../construction-rules.js';
import {farmCapacity} from '../quest-rules.js';
import {EN} from '../farm-i18n.js';
import {projectFarm} from '../friend-view-rules.js';
test('all 20 city models are real, bounded GLB 2.0 meshes, localized and purchasable',()=>{
 assert.equal(Object.keys(BASE_CITY_CATALOG).length,20);let bytes=0;
 const ref=cityDemoState(1700000000000),prior=structuredClone(ref);
 const defs=Array.from({length:16},()=>({name:'legacy'}));
 Object.assign(defs,MODERN_BUILDINGS);
 for(const [type,d] of Object.entries(BASE_CITY_CATALOG)){
  assert.ok(EN[d.name],d.name);assert.equal(d.model,type);
  const data=readFileSync(new URL('../assets/'+type+'.glb',import.meta.url));bytes+=data.length;
  assert.equal(data.toString('ascii',0,4),'glTF');assert.equal(data.readUInt32LE(4),2);assert.equal(data.readUInt32LE(8),data.length);
  const json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString('utf8'));
  assert.ok(json.meshes.length>0);assert.ok(json.meshes.some(m=>m.primitives.some(p=>Number.isInteger(p.attributes.POSITION))));
  const a=planConstructionPurchase(ref,{def:d,type,baseCount:16},2);
  assert.equal(a.error,undefined);assert.equal(a.total,d.cost*2);assert.ok(a.ids.every(i=>a.state.positions[i].stored));
  assert.equal(a.state.buildingIds[a.ids[0]],type);assert.deepEqual(ref,prior);
  const restored=Array.from({length:16},()=>({name:'legacy'}));Object.assign(restored,MODERN_BUILDINGS);
  restoreBuildingDefinitions(JSON.parse(JSON.stringify(a.state)),restored,16);
  assert.equal(a.ids.every(i=>restored[i].buildingType===type),true);assert.equal(restored.length,16);
 }
 assert.ok(bytes<2500000);
});
test('city is a separate demo; visual visit contains only placed buildings and props, capacity excludes street infrastructure',()=>{
 assert.ok(isCityDemo('/city-demo'));assert.ok(!isCityDemo('/villa-demo'));assert.notEqual(CITY_DEMO_KEY,VILLA_DEMO_KEY);
 const s=cityDemoState(),before=structuredClone(s);
 assert.equal(farmCapacity(s).buildings,11);
 const v=projectFarm(s);assert.equal(v.objects.filter(x=>x.model==='city-airport-v1').length,1);
 assert.equal(v.objects.filter(x=>x.model==='city-road-turn-v1').length,0);
 assert.ok(v.objects.filter(x=>x.model==='city-car-v1').length>=1);
 assert.deepEqual(s,before);
 for(const type of Object.keys(BASE_CITY_CATALOG))assert.ok(s.decor.some(i=>s.buildingIds[i]===type&&s.positions[i].stored));
});
test('new road compatibility is limited to pavement with vehicle or street furniture, no building/plot overlap',()=>{
 for(const type of ['vehicle','streetFurniture']){assert.ok(cityStreetOverlap('street',type));assert.ok(cityStreetOverlap(type,'street'))}
 for(const [a,b] of [['street','building'],['vehicle','vehicle'],['street','street'],['street',undefined],[undefined,undefined],['building','streetFurniture']])assert.equal(cityStreetOverlap(a,b),false);
});
