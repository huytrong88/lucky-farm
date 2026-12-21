import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MOBILITY_CATALOG,MOBILITY_NEW_CATALOG,LANDSCAPE_CATALOG,BASE_CITY_CATALOG,MOBILITY_DEMO_KEY,MOBILITY_DISTRICTS,LANDSCAPE_DEMO_KEY,mobilityDemoState,landscapeDemoState,isMobilityDemo} from '../modern-building-catalog.js';
import {planConstructionPurchase,restoreBuildingDefinitions} from '../construction-rules.js';
import {EN} from '../farm-i18n.js';
import {buildTransportGraph,routePorts,routeAt,initialRoute,routePosition,advanceRoute,signalPhase,walkable,chooseWalkTarget,mobilityOverlap,vehicleFamily,routeFamily,isMobilityTile} from '../mobility-rules.js';
const state=mobilityDemoState(1_700_000_000_000);
const objects=s=>s.decor.map(id=>({id,type:s.buildingIds[id],...s.positions[id]}));
test('13 original assets, 40 item price catalogue with exactly 1.5x rounded price; old catalog unchanged',()=>{
 assert.equal(Object.keys(MOBILITY_NEW_CATALOG).length,13);assert.equal(Object.keys(MOBILITY_CATALOG).length,40);assert.equal(Object.keys(LANDSCAPE_CATALOG).length,27);assert.equal(Object.keys(BASE_CITY_CATALOG).length,20);
 for(const [type,d] of Object.entries({...LANDSCAPE_CATALOG,...MOBILITY_NEW_CATALOG})){
  const upgraded=MOBILITY_CATALOG[type];assert.equal(upgraded.cost,Math.round(d.cost*1.5));
  assert.ok(EN[d.name],type);assert.ok(upgraded.cost>0);
  const purchase=planConstructionPurchase(state,{def:upgraded,type,baseCount:16},1);
  assert.equal(purchase.error,undefined);assert.equal(purchase.total,upgraded.cost);assert.equal(purchase.state.positions[purchase.ids[0]].stored,true);
  const defs=Array(16).fill(null);Object.assign(defs,MOBILITY_CATALOG);restoreBuildingDefinitions(purchase.state,defs,16);assert.equal(defs[purchase.ids[0]].model,type);
 }
 for(const type of Object.keys(MOBILITY_NEW_CATALOG)){
  const bytes=readFileSync(new URL('../assets/'+type+'.glb',import.meta.url));const j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);assert.ok(j.meshes[0].primitives.length>=2);assert.ok(bytes.length<400000);
  const a=j.meshes.flatMap(m=>m.primitives).map(p=>j.accessors[p.attributes.POSITION]);
  if(/grass|rail|runway/.test(type)){
   for(const axis of [0,2])assert.ok(Math.abs(Math.max(...a.map(x=>x.max[axis]))-Math.min(...a.map(x=>x.min[axis]))-3)<.001,type);
  }
 }
});
test('new preview is isolated; original fixtures and anchors survive',()=>{
 const prior=landscapeDemoState(1_700_000_000_000);for(const id of prior.decor){assert.equal(state.buildingIds[id],prior.buildingIds[id]);assert.deepEqual(state.positions[id],prior.positions[id])}
 assert.ok(isMobilityDemo('/mobility-demo'));assert.notEqual(MOBILITY_DEMO_KEY,LANDSCAPE_DEMO_KEY);assert.equal(new Set(state.decor).size,state.decor.length);assert.equal(MOBILITY_DISTRICTS.length,18);
 for(const type of Object.keys(MOBILITY_NEW_CATALOG)){assert.ok(objects(state).some(p=>p.type===type&&!p.stored));assert.ok(objects(state).some(p=>p.type===type&&p.stored))}
});
test('route ports rotate correctly; only reciprocal neighboring tiles connect',()=>{
 assert.equal(routeFamily(3),null);assert.equal(isMobilityTile(3),false);assert.equal(routeFamily(undefined),null);
 assert.deepEqual(routePorts('city-road-turn-v1',Math.PI/2),[3,0]);
 const graph=buildTransportGraph([{type:'city-road-straight-v1',x:1.5,z:1.5,angle:0},{type:'city-road-straight-v1',x:1.5,z:4.5,angle:Math.PI/2},{type:'city-runway-v1',x:1.5,z:-1.5,angle:0}]);
 assert.equal(routeAt(graph,'road',1.5,1.5).links.length,0);assert.equal(initialRoute(graph,'road',{x:1.5,z:1.5}),null);assert.equal(routeAt(graph,'runway',1.5,1.5),null);
});
test('cars, bus, aircraft and train traverse connected routes for long periods with no anchor mutations',()=>{
 const graph=buildTransportGraph(objects(state));const before=structuredClone(state);
 const cars=objects(state).filter(p=>!p.stored&&vehicleFamily(p.type));
 for(const a of cars){
  let route=initialRoute(graph,vehicleFamily(a.type),a,5);assert.ok(route,a.type);
  const visited=new Set();for(let i=0;i<900;i++){route=advanceRoute(graph,route,.15);assert.ok(route);const p=routePosition(graph,route);assert.ok(p&&Number.isFinite(p.x)&&Number.isFinite(p.z));assert.ok(routeAt(graph,vehicleFamily(a.type),p.x,p.z),a.type);visited.add(route.from)}
  assert.ok(visited.size>=5,a.type);
 }
 assert.deepEqual(state,before);
 const rails=[...graph.values()].filter(p=>p.family==='rail');assert.equal(rails.length,20);assert.ok(rails.every(p=>p.links.length===2));
});
test('stop on red or yellow without reversing and resume on green',()=>{
 assert.deepEqual([0,6,8,13].map(s=>signalPhase(s)),['green','yellow','red','green']);
 const graph=buildTransportGraph(objects(state));let r=initialRoute(graph,'road',{x:-1.5,z:7.89,angle:Math.PI/2});
 for(let i=0;i<40;i++)r=advanceRoute(graph,r,.15,()=>false);assert.equal(r.progress,.70);
 const before=routePosition(graph,r);r=advanceRoute(graph,r,2,()=>true);assert.notDeepEqual(routePosition(graph,r),before);
});
test('pedestrians select walkable local segments and reject buildings or unowned land',()=>{
 const cells=new Set();for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)cells.add(x+','+z);
 const blocks=[{minX:1,maxX:3,minZ:-3,maxZ:3}];assert.equal(walkable(2,0,cells,blocks),false);assert.equal(walkable(15,0,cells,blocks),false);
 const a={x:0,z:0};let p=a;
 for(let i=0;i<30;i++){const t=chooseWalkTarget(p,a,cells,blocks,i);assert.ok(t);assert.ok(Math.hypot(t.x,t.z)<=6);for(let j=1;j<=10;j++)assert.ok(walkable(p.x+(t.x-p.x)*j/10,p.z+(t.z-p.z)*j/10,cells,blocks));p=t;}
 assert.equal(mobilityOverlap('rail','train'),true);assert.equal(mobilityOverlap('runway','aircraft'),true);assert.equal(mobilityOverlap('grass','pedestrian'),true);assert.equal(mobilityOverlap('rail','vehicle'),false);
});
