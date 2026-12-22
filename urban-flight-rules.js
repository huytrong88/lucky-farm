// Fictional city-flight animation, not a real aircraft control system.
// One active aircraft for the entire city; other aircraft stay at distinct bays.
import {samplePath,nearestDistance} from './urban-life-rules.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z,(b.y||0)-(a.y||0));
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const MIN_FLIGHT_RUNWAY=18, CRUISE_HEIGHT=38, AIR_DWELL=14;
const y0=.10;
export function flightFrame(path,anchor){
 const s=samplePath(path,path.min),e=samplePath(path,path.max),length=Math.hypot(e.x-s.x,e.z-s.z);
 if(path.loop||length<MIN_FLIGHT_RUNWAY||Math.abs(length-path.length)>.5)return null;
 const d={x:(e.x-s.x)/length,z:(e.z-s.z)/length},mid={x:(s.x+e.x)/2,z:(s.z+e.z)/2};
 return {start:s,end:e,d,side:{x:d.z,z:-d.x},mid,length,smin:path.min,smax:path.max};
}
function local(f,u,v,y=y0){return {x:f.mid.x+f.d.x*u+f.side.x*v,z:f.mid.z+f.d.z*u+f.side.z*v,y}}
function project(f,p){const x=p.x-f.mid.x,z=p.z-f.mid.z;return {u:x*f.d.x+z*f.d.z,v:x*f.side.x+z*f.side.z}}
function point(x,y,z,w,t){return .5*((2*y)+(-x+z)*t+(2*x-5*y+4*z-w)*t*t+(-x+3*y-3*z+w)*t*t*t)}
function curve(points,curved=true){
 const out=[],push=p=>{const prev=out.at(-1);if(!prev||distance(prev,p)>.0001)out.push({...p,s:prev?prev.s+distance(prev,p):0})};
 push(points[0]);for(let i=0;i<points.length-1;i++){
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
  const steps=curved?18:1;
  for(let j=1;j<=steps;j++){const t=j/steps;push(curved?{x:point(a.x,b.x,c.x,d.x,t),z:point(a.z,b.z,c.z,d.z,t),y:Math.max(y0,point(a.y,b.y,c.y,d.y,t))}:{...c})}
 }
 return {points:out,length:out.at(-1)?.s||0};
}
function raw(p,s){
 s=clamp(s,0,p.length);const a=p.points;if(a.length===1)return a[0];let l=0,r=a.length-1;
 while(r-l>1){const m=(r+l)>>1;if(a[m].s<=s)l=m;else r=m}
 const t=(s-a[l].s)/(a[r].s-a[l].s||1);return {x:mix(a[l].x,a[r].x,t),z:mix(a[l].z,a[r].z,t),y:mix(a[l].y,a[r].y,t)}
}
function sample(p,t,banking=false){
 const at=clamp(t,0,1)*p.length,b=raw(p,at),a=raw(p,at-.43),c=raw(p,at+.43),heading=Math.atan2(c.x-a.x,c.z-a.z);
 const later=raw(p,at+1.5),earlier=raw(p,at-1.5),turn=angleDiff(Math.atan2(later.x-c.x,later.z-c.z),Math.atan2(a.x-earlier.x,a.z-earlier.z));
 return {...b,angle:heading,pitch:banking?-Math.atan2(c.y-a.y,Math.hypot(c.x-a.x,c.z-a.z))*.70:0,bank:banking?clamp(-turn*.6,-.33,.33):0};
}
function groundPose(f,u,v,y=y0,dir=1){return {...local(f,u,v,y),angle:Math.atan2(f.d.x*dir,f.d.z*dir),pitch:0,bank:0}}
export function makeFlightBays(path,stops,planes){
 const f=flightFrame(path);if(!f)return [];
 const out=[],used=[];
 // Prefer real gates, then use spaced holding bays outside the runway.
 const gates=stops.map(s=>({s,...project(f,s)}));
 const candidates=gates.map(g=>({u:clamp(g.u+(Math.abs(g.v)<5.1?(g.u<0?2.7:-2.7):0),-f.length/2+1.6,f.length/2-1.6),v:Math.sign(g.v||1)*Math.max(3.25,Math.abs(g.v)-2.05),stop:g.s.id}));
 const side=gates.length?Math.sign(gates[0].v||1):1;
 // Prefer bays on same side as gates, then additional rows if more aircraft are added.
 for(let row=0;row<Math.max(2,planes.length);row++)for(let u=-f.length/2+1.6;u<=f.length/2-1.6;u+=3.6)candidates.push({u,v:side*(3.5+row*3.3),stop:null});
 for(const plane of [...planes].sort((a,b)=>a.id-b.id)){
  const q=project(f,plane),available=candidates.filter(b=>used.every(a=>Math.hypot(a.u-b.u,a.v-b.v)>=3.25));
  available.sort((a,b)=>(a.stop===null?1000:0)+Math.hypot(a.u-q.u,a.v-q.v)-(b.stop===null?1000:0)-Math.hypot(b.u-q.u,b.v-q.v));
  const bay=available[0];if(!bay)continue;used.push(bay);out.push({id:plane.id,bay,frame:f,pose:groundPose(f,bay.u,bay.v)});
 }
 return out;
}
export function makeFlightPlan(f,bay,city){
 // Choose the runway direction nearest the bay's threshold. Turn toward the
 // city (away from the outer edge), with altitude high enough for skyscrapers.
 const dir=bay.u<=0?1:-1;
 const d={x:f.d.x*dir,z:f.d.z*dir},ff={...f,d,side:f.side};
 const bu=bay.u*dir,half=f.length/2,start=-half,end=half;
 const cityLocal=city.map(p=>project(ff,p)),mean=cityLocal.reduce((a,b)=>a+b.v,0)/(cityLocal.length||1);
 const side=mean<0?-1:1, cruise=Math.max(CRUISE_HEIGHT,city.reduce((h,p)=>Math.max(h,(p.height||0)+9),0));
 const reach=clamp(Math.max(26,...cityLocal.map(p=>p.v*side))+8,30,125);
 const upper=clamp(Math.max(end+20,...cityLocal.map(p=>p.u+12)),end+20,end+90);
 const lower=clamp(Math.min(start-20,...cityLocal.map(p=>p.u-12)),start-90,start-20);
 const P=(u,v,h)=>local(ff,u,v*side,h);
 const air=curve([P(end,0,4.3),P(end+13,0,18),P(upper,reach*.46,cruise),P(upper-6,reach*.92,cruise),P(lower+7,reach,cruise),P(lower,reach*.43,cruise),P(start-15,0,16),P(start-7,0,5),P(start,0,y0)]);
 const taxiOut=curve([local(ff,bu,bay.v),local(ff,bu,0),local(ff,start,0)],false);
 const taxiIn=curve([local(ff,end,0),local(ff,bu,0),local(ff,bu,bay.v)],false);
 return {f:ff,bay,dir,start,end,air,taxiOut,taxiIn,airTime:Math.max(17,air.length/13.5),takeoffTime:Math.max(3,f.length/8.5),landingTime:Math.max(3,f.length/9.2),outTime:Math.max(1,taxiOut.length/3.8),inTime:Math.max(1,taxiIn.length/3.8)};
}
export function makeFlightState(plan){const {f,bay,dir}=plan;return {phase:'boarding',mode:'boarding',wait:AIR_DWELL,atStop:bay.stop,clock:0,pose:groundPose(f,bay.u*dir,bay.v),flights:0,arrived:null,departed:null}}
export function stepFlight(plan,state,dt,cleared){
 const n={...state,arrived:null,departed:null},p=plan;
 if(n.phase==='boarding'){
  n.wait=Math.max(0,n.wait-dt);
  if(n.wait<=0){n.departed=n.atStop;n.atStop=null;n.phase='holding';n.mode='holding';n.clock=0}
  return n;
 }
 if(n.phase==='holding'){
  if(!cleared)return n;
  n.phase='taxi-out';n.mode='taxi-out';n.clock=0;
 }
 n.clock+=dt;
 const stage=(phase,mode=phase)=>{n.phase=phase;n.mode=mode;n.clock=0};
 switch(n.phase){
 case 'taxi-out':{
  const t=clamp(n.clock/p.outTime,0,1);n.pose=sample(p.taxiOut,t);
  if(t===1)stage('takeoff');break;
 }
 case 'takeoff':{
  const t=clamp(n.clock/p.takeoffTime,0,1),progress=.30*t+.70*t*t,h=smooth(clamp((progress-.56)/.44,0,1))*4.2;
  n.pose={...groundPose(p.f,mix(p.start,p.end,progress),0,y0+h),pitch:-.19*smooth(clamp((progress-.45)/.3,0,1))};
  if(t===1)stage('airborne','climb');break;
 }
 case 'airborne':{
  const t=clamp(n.clock/p.airTime,0,1);n.pose=sample(p.air,t,true);n.mode=t<.19?'climb':t>.79?'approach':'cruise';
  if(t===1){n.pose=groundPose(p.f,p.start,0);stage('landing')}break;
 }
 case 'landing':{
  const t=clamp(n.clock/p.landingTime,0,1),progress=1-(.65*(1-t)**2+.35*(1-t));
  n.pose={...groundPose(p.f,mix(p.start,p.end,progress),0),pitch:-.11*(1-t)};
  if(t===1)stage('taxi-in');break;
 }
 case 'taxi-in':{
  const t=clamp(n.clock/p.inTime,0,1);n.pose=sample(p.taxiIn,t);
  if(t===1){n.pose=groundPose(p.f,p.bay.u*p.dir,p.bay.v);stage('boarding');n.wait=AIR_DWELL;n.atStop=p.bay.stop;n.arrived=p.bay.stop;n.flights++}break;
 }
 }
 return n;
}
// Round-robin dispatcher, never gives an aircraft on a runway clearance while
// another aircraft is in a flight/taxi phase. All others are parked off runway.
export function nextAirClearance(states,lastId=null){
 const running=states.filter(v=>!['boarding','holding'].includes(v.state.phase));
 if(running.length)return running[0].id;
 const waiting=states.filter(v=>v.state.phase==='holding').map(v=>v.id).sort((a,b)=>a-b);
 return waiting.find(id=>lastId===null||id>lastId)??waiting[0]??null;
}
