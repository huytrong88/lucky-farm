import test from 'node:test';
import assert from 'node:assert/strict';
import {urbanDemoState} from '../urban-city-catalog.js';
import {buildTransportGraph,travelPath,stopMarkers,vehicleOverlap} from '../urban-life-rules.js';
import {flightFrame,makeFlightBays,makeFlightPlan,makeFlightState,stepFlight,nextAirClearance} from '../urban-flight-rules.js';
import {landCost,affordableLand,planLandPurchase,landBounds} from '../land-rules.js';
import {planPlotPurchase,validPlotCount} from '../plot-rules.js';
const demo=urbanDemoState(1),items=demo.decor.filter(id=>!demo.positions[id].stored).map(id=>({id,type:demo.buildingIds[id],...demo.positions[id]}));
const graph=buildTransportGraph(items),plane=items.find(p=>p.type==='city-plane-v1'),path=travelPath(graph,'runway',plane),stops=stopMarkers(path,items);
function actors(count){
 const input=Array.from({length:count},(_,i)=>({id:i,x:plane.x,z:plane.z+i*5}));
 return makeFlightBays(path,stops,input).map(b=>{const plan=makeFlightPlan(b.frame,b.bay,items.map(p=>({...p,height:p.type==='city-tower-v1'?32:0})));return {id:b.id,plan,state:makeFlightState(plan),seen:new Set(),maxY:0,minX:Infinity,arrivals:0}});
}
function simulate(a,seconds){
 let last=null;
 for(let i=0;i<seconds*40;i++){
  const clear=nextAirClearance(a,last);
  for(const v of a){const before=v.state,after=stepFlight(v.plan,before,.025,clear===v.id);if(before.phase==='holding'&&after.phase==='taxi-out')last=v.id;v.state=after;v.seen.add(after.mode);v.maxY=Math.max(v.maxY,after.pose.y);v.minX=Math.min(v.minX,after.pose.x);if(after.flights>before.flights){v.arrivals++;assert.equal(after.wait,14);assert.equal(after.atStop,v.plan.bay.stop)}
   assert.ok([after.pose.x,after.pose.z,after.pose.y,after.pose.angle,after.pose.pitch,after.pose.bank].every(Number.isFinite));assert.ok(after.pose.y>=.099);
   assert.ok(Math.hypot(after.pose.x-before.pose.x,after.pose.z-before.pose.z,after.pose.y-before.pose.y)<1.1,'no position teleport');}
  assert.ok(a.filter(v=>!['boarding','holding'].includes(v.state.phase)).length<=1,'one active aircraft at a time');
  for(let j=0;j<a.length;j++)for(let k=j+1;k<a.length;k++){const p=a[j].state.pose,q=a[k].state.pose;if(p.y<2&&q.y<2)assert.equal(vehicleOverlap({...p,width:2.42,length:2.5},{...q,width:2.42,length:2.5},0),false,'ground aircraft cannot overlap')}
 }
}
test('complete boarding/takeoff/city circuit/landing/return cycle repeats, above highest city building',()=>{
 const a=actors(1);assert.equal(a.length,1);simulate(a,180);const v=a[0];assert.ok(v.arrivals>=2);
 for(const phase of ['boarding','holding','taxi-out','takeoff','climb','cruise','approach','landing','taxi-in'])assert.ok(v.seen.has(phase),phase);
 assert.ok(v.maxY>=41);assert.ok(v.minX<0,'flies around west side of city');
});
test('three aircraft use distinct bays, one clearance at a time and all eventually fly',()=>{
 const a=actors(3);assert.equal(a.length,3);simulate(a,330);assert.ok(a.every(v=>v.arrivals>=1));
});
test('short runway does not take off',()=>{const g=buildTransportGraph(items.filter(p=>p.type==='city-runway-v1'&&p.z<-10)),p=travelPath(g,'runway',plane);assert.ok(p);assert.equal(flightFrame(p),null)});
test('fixed 50 per expansion cell, over former limit, no level gate, adjacency and atomic save',()=>{
 const g={coins:100000,plots:Array(9).fill(null),land:{left:0,right:3,top:0,bottom:3,paid:999,cells:['0,0']},layout:{}};
 const before=structuredClone(g),add=Array.from({length:100},(_,i)=>(i+1)+',0');
 assert.equal(landCost(100),5000);assert.equal(affordableLand(g),2000);const p=planLandPurchase(g,g.land.cells,add);assert.equal(p.count,100);assert.equal(p.state.coins,95000);assert.equal(p.state.land.paid,1099);assert.equal(p.state.land.right,303);assert.deepEqual(g,before);
 assert.deepEqual(landBounds(p.state.land.cells),{left:0,right:303,top:0,bottom:3});assert.ok(planLandPurchase(g,g.land.cells,['3,0']).error);assert.ok(planLandPurchase(g,g.land.cells,['0,0']).error);
 assert.ok(planLandPurchase({...g,coins:49},g.land.cells,['1,0']).error);
 const q=planPlotPurchase(p.state,1,200);assert.equal(q.cost,8000);assert.equal(q.state.plots.length,209);assert.ok(validPlotCount(q.state));
});
