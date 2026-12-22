import {buildTransportGraph,routeFamily,routeAt,isPedestrian} from './mobility-rules.js';
export {buildTransportGraph};
const TAU=Math.PI*2;
const hypot=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const unit=(a,b)=>{const d=hypot(a,b)||1;return {x:(b.x-a.x)/d,z:(b.z-a.z)/d}};
const dot=(a,b)=>a.x*b.x+a.z*b.z;
const right=v=>({x:v.z,z:-v.x});
const plus=(a,b,k=1)=>({x:a.x+b.x*k,z:a.z+b.z*k});
const mod=(v,n)=>((v%n)+n)%n;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const STOP_FAMILY=Object.freeze({'city-bus-stop-v1':'road','city-rail-platform-v1':'rail','city-air-gate-v1':'runway'});
export const ACTIVITY_TYPES=Object.freeze({'city-swimming-pool-v1':'swim','city-football-v1':'football','city-stadium-v1':'football','city-station-v1':'station','city-airport-v1':'airport',...Object.fromEntries(Object.keys(STOP_FAMILY).map(k=>[k,'transit']))});
export const urbanContextOverlap=(a,b)=>isPedestrian(a)&&!!ACTIVITY_TYPES[b]||isPedestrian(b)&&!!ACTIVITY_TYPES[a];
export const VEHICLE_SPEC=Object.freeze({
 'city-car-v1':{family:'road',speed:3.05,length:1.75,width:.88,dwell:6,seats:2},
 'city-bus-v1':{family:'road',speed:2.25,length:2.8,width:.90,dwell:9,seats:4},
 'city-train-v1':{family:'rail',speed:3.15,length:6.85,width:.86,dwell:13,seats:9},
 'city-plane-v1':{family:'runway',speed:3.3,length:2.5,width:2.42,dwell:14,seats:4},
});
export const COACH_SPACING=2.23;
export function closestNode(graph,family,p,max=Infinity){
 let best=null,d=max;
 for(const n of graph.values())if(n.family===family){const h=hypot(n,p);if(h<d){d=h;best=n}}
 return best;
}
export function component(graph,start){
 const out=[],seen=new Set(),queue=[start];while(queue.length){const n=queue.shift();if(!n||seen.has(n.key))continue;seen.add(n.key);out.push(n);for(const k of n.links)queue.push(graph.get(k))}return out;
}
function pathBetween(graph,a,b){
 const seen=new Map([[a.key,null]]),q=[a];
 while(q.length){const n=q.shift();if(n===b){const out=[];for(let key=b.key;key!==null;key=seen.get(key))out.push(graph.get(key));return out.reverse()}
  for(const k of n.links)if(!seen.has(k)){seen.set(k,n.key);q.push(graph.get(k))}}
 return [];
}
// Trace a continuous loop, preferring straight segments; only turn at junctions
// when a selected direction or the end of a street requires it. No per-tile zigzag.
function traceLoop(graph,start,angle,seed=0){
 const max=component(graph,start).length*5+6,visited=new Set(),nodes=[start];
 let prev=null,current=start;
 for(let i=0;i<max;i++){
  const dir=prev?unit(prev,current):{x:Math.sin(angle||0),z:Math.cos(angle||0)};
  let next=current.links.map(k=>graph.get(k)).filter(n=>n&&n!==prev);
  if(!next.length)next=current.links.map(k=>graph.get(k));
  if(!next.length)return [];
  next.sort((a,b)=>{
   const ua=unit(current,a),ub=unit(current,b);
   const score=(n,u)=>dot(dir,u)*5+(visited.has(current.key+'>'+n.key)?-20:0)+(seed%2?1:-1)*(dir.x*u.z-dir.z*u.x)*.2;
   return score(b,ub)-score(a,ua);
  });
  const n=next[0];visited.add(current.key+'>'+n.key);
  if(n===start&&nodes.length>1)return nodes;
  nodes.push(n);prev=current;current=n;
 }
 const ret=pathBetween(graph,current,start);return ret.length?nodes.concat(ret.slice(1,-1)):[];
}
function pathGeometry(nodes,lane,loop,family){
 const out=[],markers=[];let total=0;
 const push=p=>{const last=out.at(-1);if(last){const d=hypot(last,p);if(d<1e-5)return total;total+=d}out.push({...p,s:total});return total};
 const curve=(a,c,b,t)=>({x:(1-t)**2*a.x+2*t*(1-t)*c.x+t*t*b.x,z:(1-t)**2*a.z+2*t*(1-t)*c.z+t*t*b.z});
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i],prev=nodes[i-1]||(loop?nodes.at(-1):null),next=nodes[i+1]||(loop?nodes[0]:null);
  const incoming=prev?unit(prev,n):unit(n,next),outgoing=next?unit(n,next):incoming;
  const a=plus(n,right(incoming),lane),b=plus(n,right(outgoing),lane);
  let m;
  if(!prev||!next||dot(incoming,outgoing)>.98){m=push(a)}
  else{
   const turn=dot(incoming,outgoing)<-.98,bend=family==='rail'?.35:turn?.70:.82;
   const p=plus(a,incoming,-bend),q=plus(b,outgoing,bend);
   const control=turn?plus(n,incoming,lane?1.20:.10):plus(plus(n,right(incoming),lane),right(outgoing),lane);
   push(p);
   for(let j=1;j<=10;j++){const d=push(curve(p,control,q,j/10));if(j===5)m=d}
  }
  markers.push({key:n.key,x:n.x,z:n.z,s:m??total,links:n.links.length});
 }
 if(loop&&out.length>1)push(out[0]);
 return {points:out,length:total,markers,loop,family};
}
export function travelPath(graph,family,anchor,{lane,seed=0,walk=false}={}){
 const start=routeAt(graph,family,anchor.x,anchor.z)||(walk?closestNode(graph,family,anchor,2.17):null);
 if(!start||!start.links.length)return null;
 const connected=component(graph,start),ends=connected.filter(n=>n.links.length===1);
 let nodes,loop=true;
 if(family==='runway'||family==='rail'&&ends.length){
  if(ends.length<2)return null;
  nodes=pathBetween(graph,ends[0],ends.at(-1));loop=false;
 }else nodes=traceLoop(graph,start,anchor.angle,seed);
 // A rail train needs a continuous route long enough for three real coaches.
 if(nodes.length<2)return null;
 lane??=family==='road'?(walk?1.27:.51):0;
 const path=pathGeometry(nodes,lane,loop,family);
 if(path.length<(family==='rail'?7.2:2.5))return null;
 const bounds=family==='rail'&&!loop?[COACH_SPACING+1.05,path.length-COACH_SPACING-1.05]:[0,path.length];
 if(bounds[1]<=bounds[0])return null;
 path.min=bounds[0];path.max=bounds[1];path.lane=lane;
 return path;
}
function rawSample(path,s){
 s=path.loop?mod(s,path.length):clamp(s,0,path.length);
 const arr=path.points;let l=0,r=arr.length-1;
 while(r-l>1){const m=(l+r)>>1;if(arr[m].s<=s)l=m;else r=m}
 const a=arr[l],b=arr[r],t=(s-a.s)/(b.s-a.s||1);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
}
export function samplePath(path,s,dir=1){
 const p=rawSample(path,s),a=rawSample(path,s-.13),b=rawSample(path,s+.13);
 return {...p,angle:Math.atan2((b.x-a.x)*dir,(b.z-a.z)*dir)};
}
export function nearestDistance(path,p,angle){
 let best=0,score=Infinity;
 for(let s=0;s<path.length+.001;s+=.23){const q=samplePath(path,s),x=hypot(q,p)+(Number.isFinite(angle)?(1-Math.cos(q.angle-angle))*.28:0);if(x<score){score=x;best=s}}
 return clamp(best,path.min,path.max);
}
export function trainCoaches(path,s,dir=1){
 // Reference point is middle coach; each carriage follows its own tangent
 // and remains coupled across turns, instead of rigidly sliding sideways.
 return [COACH_SPACING,0,-COACH_SPACING].map(d=>samplePath(path,s+d*dir,dir));
}
export function upcoming(path,s,marker,dir=1){
 const v=(marker-s)*dir;
 return path.loop?mod(v,path.length):v;
}
export function stopMarkers(path,items){
 const stops=[];
 for(const item of items){
  if(item.stored||STOP_FAMILY[item.type]!==path.family)continue;
  let nearest=null,d=Infinity;
  for(const m of path.markers){const p=samplePath(path,m.s),score=hypot(p,item);if(score<d){nearest=m;d=score}}
  // Only stops genuinely alongside the active route are actionable.
  if(nearest&&d<(path.family==='road'?3.4:path.family==='runway'?8:4.9)){
   const s=clamp(nearest.s,path.min,path.max);
   stops.push({id:item.id,s,x:item.x,z:item.z,angle:item.angle||0,family:path.family});
  }
 }
 return stops.sort((a,b)=>a.s-b.s);
}
export function junctionMarkers(path,graph,signals){
 const out=[];
 for(const m of path.markers){
  if(m.links<3||!signals.some(p=>hypot(m,p)<2.6))continue;
  // Stop before the junction on the approaching lane, not at its centre.
  const approach=path.loop?mod(m.s-1.25,path.length):Math.max(0,m.s-1.25);
  out.push({s:approach,key:m.key,heading:samplePath(path,approach).angle});
 }
 return out;
}
export function intersectionPhase(seconds,heading,offset=0){
 const ns=Math.abs(Math.cos(heading))>=Math.abs(Math.sin(heading)),t=mod(seconds+offset,18),phase=ns?t:mod(t+9,18);
 return phase<6?'green':phase<8?'yellow':'red';
}
export function makeVehicleState(path,anchor,stops,spec){
 let s=nearestDistance(path,anchor,anchor.angle);const close=stops.find(m=>Math.min(Math.abs(m.s-s),path.loop?path.length-Math.abs(m.s-s):Infinity)<.5);if(close)s=close.s;const pose=samplePath(path,s);
 const dir=path.loop?1:Math.cos(pose.angle-(anchor.angle||0))>=0?1:-1;
 return {s,dir,wait:0,atStop:null,skipStop:null,travelSince:Infinity,mode:'moving',speed:spec.speed};
}
export function stepVehicle(path,state,spec,stops,junctions,time,dt){
 let n={...state,arrived:null,departed:null};
 if(n.wait>0){n.wait=Math.max(0,n.wait-dt);n.mode='boarding';if(n.wait===0){n.departed=n.atStop;n.atStop=null;n.mode='moving'}return n}
 let d=spec.speed*dt;
 const nextStop=stops.map(m=>({...m,ahead:upcoming(path,n.s,m.s,n.dir)})).filter(m=>m.ahead>=-.001&&!(n.skipStop===m.id&&n.travelSince<3.5)).sort((a,b)=>a.ahead-b.ahead)[0];
 if(nextStop&&nextStop.ahead<=d+.06){
  n.s=nextStop.s;n.wait=spec.dwell;n.atStop=nextStop.id;n.skipStop=nextStop.id;n.travelSince=0;n.arrived=nextStop.id;n.mode='boarding';return n;
 }
 if(path.family==='road'){
  const red=junctions.map(m=>({...m,ahead:upcoming(path,n.s,m.s,n.dir)})).filter(m=>m.ahead>=-.001&&intersectionPhase(time,m.heading)!=='green').sort((a,b)=>a.ahead-b.ahead)[0];
  if(red&&red.ahead<=d+.03){d=Math.max(0,red.ahead);n.mode='signal'}else n.mode='moving';
 }else n.mode='moving';
 n.s+=d*n.dir;n.travelSince+=d;
 if(path.loop)n.s=mod(n.s,path.length);
 else if(n.s>=path.max){n.s=path.max;n.dir=-1}else if(n.s<=path.min){n.s=path.min;n.dir=1}
 return n;
}
// Oriented-rectangle separation (SAT), including the elongated bus. A
// different, parallel lane is not treated as an obstacle merely due to nearness.
export function vehicleOverlap(a,b,margin=.035){
 const axes=p=>[{x:Math.sin(p.angle),z:Math.cos(p.angle)},{x:Math.cos(p.angle),z:-Math.sin(p.angle)}];
 const A=axes(a),B=axes(b),delta={x:b.x-a.x,z:b.z-a.z};
 for(const v of [...A,...B]){
  const ar=(a.length/2+margin)*Math.abs(dot(v,A[0]))+(a.width/2+margin)*Math.abs(dot(v,A[1]));
  const br=(b.length/2+margin)*Math.abs(dot(v,B[0]))+(b.width/2+margin)*Math.abs(dot(v,B[1]));
  if(Math.abs(dot(delta,v))>=ar+br)return false;
 }
 return true;
}
export function trafficClear(candidate,others){
 return !others.some(o=>o.id!==candidate.id&&o.family===candidate.family&&vehicleOverlap(candidate,o));
}
export function pedestrianClear(p,others,r=.40){
 return !others.some(o=>o.id!==p.id&&Math.hypot(o.x-p.x,o.z-p.z)<r);
}
export function toWorld(p,x,z){
 const a=p.angle||0;return {x:p.x+x*Math.cos(a)+z*Math.sin(a),z:p.z-x*Math.sin(a)+z*Math.cos(a)};
}
export function toLocal(p,x,z){
 const a=p.angle||0,dx=x-p.x,dz=z-p.z;return {x:dx*Math.cos(a)-dz*Math.sin(a),z:dx*Math.sin(a)+dz*Math.cos(a)};
}
const zoneDimensions={
 'city-swimming-pool-v1':{centerX:-.73,centerZ:-.15,hx:2.35,hz:1.78,outerX:3.8,outerZ:2.9,lift:.31},
 'city-football-v1':{centerX:0,centerZ:0,hx:3.93,hz:2.36,outerX:4.5,outerZ:3,lift:.27},
 'city-stadium-v1':{centerX:0,centerZ:0,hx:3.35,hz:2.25,outerX:6,outerZ:5,lift:.27},
 'city-station-v1':{centerX:0,centerZ:0,hx:5.5,hz:3.5,outerX:5.8,outerZ:3.6,lift:.2},
 'city-airport-v1':{centerX:0,centerZ:0,hx:7.2,hz:4.5,outerX:7.5,outerZ:4.8,lift:.2},
 'city-bus-stop-v1':{centerX:0,centerZ:0,hx:1.33,hz:.51,outerX:1.65,outerZ:.95,lift:.22},
 'city-rail-platform-v1':{centerX:0,centerZ:0,hx:4.65,hz:.65,outerX:5.2,outerZ:1.1,lift:.22},
 'city-air-gate-v1':{centerX:0,centerZ:0,hx:1.95,hz:.60,outerX:2.3,outerZ:1.1,lift:.22},
};
export function contextAt(anchor,items,graph){
 let chosen=null,best=Infinity;
 for(const p of items){
  if(p.stored||!ACTIVITY_TYPES[p.type])continue;
  const d=zoneDimensions[p.type],loc=toLocal(p,anchor.x,anchor.z);
  if(Math.abs(loc.x)>d.outerX+.12||Math.abs(loc.z)>d.outerZ+.12)continue;
  const score=hypot(p,anchor)+(STOP_FAMILY[p.type]?-1:0);if(score<best){best=score;chosen={mode:ACTIVITY_TYPES[p.type],zone:{...p,...d}}}
 }
 if(chosen?.mode==='station'||chosen?.mode==='airport'){
  const family=chosen.mode==='station'?'rail':'runway';
  const stop=items.filter(p=>!p.stored&&STOP_FAMILY[p.type]===family&&hypot(p,chosen.zone)<17).sort((a,b)=>hypot(a,chosen.zone)-hypot(b,chosen.zone))[0];
  if(stop)return {mode:'transit',zone:{...stop,...zoneDimensions[stop.type]},walkFrom:anchor};
 }
 if(chosen)return chosen;
 const road=closestNode(graph,'road',anchor,2.15);
 if(road&&Math.abs(anchor.x-road.x)<=1.5&&Math.abs(anchor.z-road.z)<=1.5)return {mode:'sidewalk'};
 return {mode:'wander'};
}
export function zoneTarget(zone,seed){
 const a=seed*2.39996323,rad=.55+.40*(.5+.5*Math.sin(seed*1.37));
 return toWorld(zone,zone.centerX+Math.cos(a)*zone.hx*rad,zone.centerZ+Math.sin(a)*zone.hz*rad);
}
export function insideZone(zone,p,pad=.06){
 const local=toLocal(zone,p.x,p.z);
 return Math.abs(local.x-zone.centerX)<=zone.hx+pad&&Math.abs(local.z-zone.centerZ)<=zone.hz+pad;
}
export function boardSeat(coach,slot,train=false){
 const x=(slot%2===0?-1:1)*(train?.19:.22),z=(Math.floor(slot/2)%3-1)*(train?.41:.53);
 return {...toWorld(coach,x,z),angle:coach.angle+(slot%2===0?Math.PI/2:-Math.PI/2),lift:train?.43:.32};
}
export function canBoard(person,vehicle,stopId){
 return person.mode==='waiting'&&person.stopId===stopId&&vehicle.atStop===stopId&&vehicle.wait>=2&&vehicle.passengers.length<vehicle.seats;
}
