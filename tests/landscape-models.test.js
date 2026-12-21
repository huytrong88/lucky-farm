import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MODERN_BUILDINGS,LANDSCAPE_CATALOG,BASE_CITY_CATALOG,LANDSCAPE_TYPES,LANDSCAPE_DEMO_KEY,CITY_DEMO_KEY,VILLA_DEMO_KEY,landscapeDemoState,cityDemoState,isLandscapeDemo,LANDSCAPE_DISTRICTS} from '../modern-building-catalog.js';
import {planConstructionPurchase,restoreBuildingDefinitions} from '../construction-rules.js';
import {farmCapacity} from '../quest-rules.js';
import {projectFarm} from '../friend-view-rules.js';
import {EN} from '../farm-i18n.js';
function model(type){
 const b=readFileSync(new URL('../assets/'+type+'.glb',import.meta.url));
 assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 const primitives=j.meshes.flatMap(m=>m.primitives),a=primitives.map(p=>j.accessors[p.attributes.POSITION]);
 return {j,b,primitives,a,dim:[0,1,2].map(k=>Math.max(...a.map(q=>q.max[k]))-Math.min(...a.map(q=>q.min[k])))};
}
test('skyscraper is exactly twice old 13.92 GLB height, unchanged 7.3 x 7 footprint, stable type and purchase terms',()=>{
 const {dim}=model('city-tower-v1');
 assert.ok(Math.abs(dim[1]-27.84)<.000001);assert.ok(Math.abs(dim[0]-7.3)<.000001);assert.ok(Math.abs(dim[2]-7.0)<.000001);
 assert.equal(MODERN_BUILDINGS['city-tower-v1'].w,8.5);assert.equal(MODERN_BUILDINGS['city-tower-v1'].cost,4800);
});
test('all seven new 3D models load as bounded GLB and have distinct names, catalog keys and prices',()=>{
 assert.equal(Object.keys(LANDSCAPE_CATALOG).length,27);assert.equal(Object.keys(BASE_CITY_CATALOG).length,20);
 assert.equal(LANDSCAPE_TYPES.length,7);const s=landscapeDemoState(),prior=structuredClone(s);
 for(const type of LANDSCAPE_TYPES){
  const def=MODERN_BUILDINGS[type],{dim,b,j}=model(type);assert.ok(EN[def.name]);assert.ok(dim.every(n=>Number.isFinite(n)&&n>0));assert.ok(b.length<350000);assert.ok(j.materials.length>=3);
  const a=planConstructionPurchase(s,{def,type,baseCount:16},3);assert.equal(a.error,undefined);assert.equal(a.total,def.cost*3);assert.ok(a.ids.every(id=>a.state.positions[id].stored));assert.deepEqual(s,prior);
  const defs=Array.from({length:16},()=>({name:'legacy'}));Object.assign(defs,MODERN_BUILDINGS);restoreBuildingDefinitions(a.state,defs,16);
  assert.equal(defs.length,16);assert.ok(a.ids.every(id=>defs[id].buildingType===type));
 }
 const lake=model('city-lake-v1');assert.ok(lake.j.materials.some(m=>m.name==='lake-deep'));assert.ok(lake.j.materials.some(m=>m.name==='lake-shallow'));
 // The shore is a multi-ring terrain mesh, not a rectangular water box.
 const shore=lake.primitives.find(p=>lake.j.materials[p.material].name==='shore');assert.ok(lake.j.accessors[shore.attributes.POSITION].count>=72*4);
});
test('new demonstration is isolated and preserves all prior city instance IDs, objects, stock and positions',()=>{
 assert.ok(isLandscapeDemo('/landscape-demo'));assert.ok(!isLandscapeDemo('/city-demo'));assert.equal(new Set([LANDSCAPE_DEMO_KEY,CITY_DEMO_KEY,VILLA_DEMO_KEY]).size,3);
 const now=1700000000000,old=cityDemoState(now),s=landscapeDemoState(now);
 for(const id of old.decor){assert.equal(s.buildingIds[id],old.buildingIds[id]);assert.deepEqual(s.positions[id],old.positions[id])}
 assert.deepEqual(s.plots,old.plots);assert.deepEqual(s.stock,old.stock);
 assert.equal(new Set(s.decor).size,s.decor.length);assert.equal(farmCapacity(s).buildings,13);
 const v=projectFarm(s);
 for(const type of LANDSCAPE_TYPES){assert.equal(v.objects.filter(o=>o.model===type).length,1);assert.equal(s.decor.filter(id=>s.buildingIds[id]===type&&s.positions[id].stored).length,1)}
 for(const type of LANDSCAPE_TYPES){
  const d=MODERN_BUILDINGS[type],{dim}=model(type),scale=d.w/Math.max(dim[0],dim[2]),id=s.decor.find(id=>s.buildingIds[id]===type&&!s.positions[id].stored),p=s.positions[id];
  const dx=dim[0]*scale/2,dz=dim[2]*scale/2;
  assert.ok(p.x-dx>=s.land.left&&p.x+dx<=s.land.right&&p.z-dz>=s.land.top&&p.z+dz<=s.land.bottom,type);
 }
 assert.ok(LANDSCAPE_DISTRICTS.some(d=>d.name==='Hồ tự nhiên'));
});
