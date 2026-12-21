import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {urbanDemoState,URBAN_CATALOG,URBAN_DEMO_KEY,URBAN_DISTRICTS,URBAN_EXTRA_MODELS,roadTileFor,isUrbanDemo} from '../urban-city-catalog.js';
import {MOBILITY_DEMO_KEY,MOBILITY_CATALOG,URBAN_STOP_CATALOG} from '../modern-building-catalog.js';
import {planConstructionPurchase} from '../construction-rules.js';
import {EN} from '../farm-i18n.js';
import {routeAt,routePorts} from '../mobility-rules.js';
import {buildTransportGraph,travelPath,samplePath,trainCoaches,VEHICLE_SPEC,stopMarkers,junctionMarkers,makeVehicleState,stepVehicle,trafficClear,vehicleOverlap,pedestrianClear,contextAt,insideZone,zoneTarget,intersectionPhase,urbanContextOverlap,boardSeat,canBoard} from '../urban-life-rules.js';
const state=urbanDemoState(1700000000000),items=state.decor.map(id=>({id,type:state.buildingIds[id],...state.positions[id]})),placed=items.filter(p=>!p.stored),graph=buildTransportGraph(placed);
const vehicles=placed.filter(p=>VEHICLE_SPEC[p.type]);
test('urban city has independent save, 43 priced SKUs, 11 districts and six valid new GLB meshes',()=>{
 assert.ok(isUrbanDemo('/urban-demo'));assert.notEqual(URBAN_DEMO_KEY,MOBILITY_DEMO_KEY);assert.equal(Object.keys(MOBILITY_CATALOG).length,40);assert.equal(Object.keys(URBAN_CATALOG).length,43);assert.equal(URBAN_DISTRICTS.length,11);
 assert.equal(new Set(state.decor).size,state.decor.length);
 for(const type of Object.keys(URBAN_CATALOG))assert.ok(items.some(p=>p.type===type&&p.stored));
 for(const [type,d] of Object.entries(URBAN_STOP_CATALOG)){assert.ok(EN[d.name]);const r=planConstructionPurchase(state,{def:d,type,baseCount:16},1);assert.equal(r.error,undefined);assert.equal(r.total,d.cost)}
 for(const type of [...Object.keys(URBAN_STOP_CATALOG),...URBAN_EXTRA_MODELS]){const b=readFileSync(new URL('../assets/'+type+'.glb',import.meta.url));assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.ok(j.meshes[0].primitives.length>=3);assert.ok(b.length<200000)}
 for(const ports of [[0],[3],[0,2],[1,3],[0,1],[1,2],[2,3],[0,1,2],[0,1,2,3]]){const t=roadTileFor(ports);assert.deepEqual(routePorts(t.type,t.angle).sort(),ports.sort())}
});
test('each road is linked reciprocally; lanes stay straight rather than zigzag on every tile',()=>{
 for(const n of graph.values())for(const k of n.links)assert.ok(graph.get(k).links.includes(n.key));
 const path=travelPath(graph,'road',{x:-25.5,z:-16.5,angle:Math.PI/2});assert.ok(path);
 const same=path.points.filter(p=>p.x>-24&&p.x<-15&&Math.abs(p.z+16.5)<1);
 assert.ok(same.length>=2);assert.ok(same.every(p=>Math.abs(p.z-same[0].z)<.0001));
 const walk=travelPath(graph,'road',{x:-25.5,z:-15.25,angle:Math.PI/2},{walk:true});assert.ok(walk);assert.ok(Math.abs(walk.lane)>1.15);
 assert.ok(trafficClear({id:1,family:'road',x:0,z:.51,angle:0,length:1.75,width:.88},[{id:2,family:'road',x:0,z:-.51,angle:Math.PI,length:1.75,width:.88}])===false,'longitudinal overlap detected');
 assert.equal(vehicleOverlap({x:.51,z:0,angle:0,length:1.75,width:.88},{x:-.51,z:0,angle:Math.PI,length:1.75,width:.88}),false,'opposing parallel lanes are separated');
 assert.equal(pedestrianClear({id:1,x:0,z:0},[{id:2,x:.2,z:0}]),false);
});
test('three-coach train follows the articulated route; two station platforms and two airport gates are on operational routes',()=>{
 const train=vehicles.find(p=>p.type==='city-train-v1'),path=travelPath(graph,'rail',train),stops=stopMarkers(path,placed);
 assert.equal(stops.length,2);assert.ok(path.loop);
 for(let s=0;s<path.length;s+=.15){
  const c=trainCoaches(path,s);
  assert.equal(c.length,3);assert.ok(c.every(p=>Number.isFinite(p.angle)&&routeAt(graph,'rail',p.x,p.z)));
  assert.ok(Math.hypot(c[0].x-c[1].x,c[0].z-c[1].z)>1.25);
  assert.ok(Math.hypot(c[1].x-c[2].x,c[1].z-c[2].z)>1.25);
 }
 const plane=vehicles.find(p=>p.type==='city-plane-v1'), runway=travelPath(graph,'runway',plane);
 assert.ok(!runway.loop);assert.equal(stopMarkers(runway,placed).length,2);
 assert.ok(vehicles.filter(p=>p.type==='city-bus-v1').every(p=>stopMarkers(travelPath(graph,'road',p),placed).length>=1));
});
test('90-second city traffic simulation moves every vehicle, stops for boarding and signals and never intersects car bodies',()=>{
 const signals=placed.filter(p=>p.type==='city-traffic-light-v1'),vs=vehicles.map(p=>{const spec=VEHICLE_SPEC[p.type],path=travelPath(graph,spec.family,p),stops=stopMarkers(path,placed),state=makeVehicleState(path,p,stops,spec);return {id:p.id,p,spec,path,stops,state,junction:junctionMarkers(path,graph,signals),pose:samplePath(path,state.s,state.dir),travel:0,arrivals:0,red:0}});
 let waits=0;
 for(let k=0;k<2000;k++){
  const occ=new Map(vs.map(v=>[v.id,{id:v.id,...v.pose,...v.spec}]));
  for(const v of vs){
   const next=stepVehicle(v.path,v.state,v.spec,v.stops,v.junction,k*.045,.045),p=samplePath(v.path,next.s,next.dir);
   if(v.spec.family!=='road'||trafficClear({id:v.id,...p,...v.spec},[...occ.values()])||next.s===v.state.s){v.travel+=Math.hypot(p.x-v.pose.x,p.z-v.pose.z);v.state=next;v.pose=p;occ.set(v.id,{id:v.id,...p,...v.spec});if(next.arrived!==null){v.arrivals++;assert.equal(next.wait,v.spec.dwell)}if(next.mode==='signal')v.red++}
   else waits++;
  }
  const cars=vs.filter(v=>v.spec.family==='road');for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)assert.equal(vehicleOverlap({...cars[i].pose,...cars[i].spec},{...cars[j].pose,...cars[j].spec},0),false);
 }
 assert.ok(vs.every(v=>v.travel>10&&v.arrivals>0));assert.ok(waits>0);assert.ok(vs.some(v=>v.red>0));assert.ok(vs.filter(v=>v.spec.family!=='road').every(v=>v.arrivals>=2));
 assert.notEqual(intersectionPhase(1,0),intersectionPhase(1,Math.PI/2));assert.equal(intersectionPhase(6,0),'yellow');assert.equal(intersectionPhase(10,Math.PI/2),'green');
});
test('context maps placed people to swimming, football, sidewalks, local wandering and transit',()=>{
 const persons=placed.filter(p=>p.type.startsWith('city-person-')),counts={};
 for(const p of persons){const c=contextAt(p,placed,graph);counts[c.mode]=(counts[c.mode]||0)+1;if(['swim','football'].includes(c.mode))for(let i=0;i<30;i++)assert.ok(insideZone(c.zone,zoneTarget(c.zone,i)))}
 assert.ok(counts.sidewalk>=12&&counts.swim>=4&&counts.football>=8&&counts.wander>=4&&counts.transit>=12);
 for(const type of ['city-swimming-pool-v1','city-football-v1','city-stadium-v1','city-station-v1','city-airport-v1','city-rail-platform-v1'])assert.ok(urbanContextOverlap('city-person-man-v1',type));
 assert.equal(urbanContextOverlap('city-person-man-v1','city-tower-v1'),false);
 const rail=placed.find(p=>p.type==='city-rail-platform-v1');const x=contextAt(rail,placed,graph);
 assert.equal(x.mode,'transit');assert.equal(x.zone.id,rail.id);assert.ok(boardSeat({x:1,z:2,angle:0},0,true).lift>0);
 assert.ok(canBoard({mode:'waiting',stopId:1},{atStop:1,wait:8,passengers:[],seats:4},1));
});
