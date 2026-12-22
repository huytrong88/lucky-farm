import {flightFrame,makeFlightBays,makeFlightPlan,makeFlightState,stepFlight,nextAirClearance} from './urban-flight-rules.js';
import {getMobilityRig,light,mobilityBounds} from './mobility-view.js';
import {routeFamily,isPedestrian,walkable,chooseWalkTarget} from './mobility-rules.js';
import {buildTransportGraph,travelPath,samplePath,nearestDistance,trainCoaches,VEHICLE_SPEC,STOP_FAMILY,stopMarkers,junctionMarkers,intersectionPhase,makeVehicleState,stepVehicle,trafficClear,pedestrianClear,contextAt,zoneTarget,insideZone,toWorld,toLocal,boardSeat} from './urban-life-rules.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const mod=(x,n)=>((x%n)+n)%n;
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const moveToward=(p,t,d)=>{
 const dx=t.x-p.x,dz=t.z-p.z,l=Math.hypot(dx,dz);
 if(l<.001)return {...p};
 const f=Math.min(1,d/l);return {x:p.x+dx*f,z:p.z+dz*f,angle:Math.atan2(dx,dz)};
};
const activeRoot=(root,p)=>root?.visible&&root.parent&&p&&!p.stored;
const rigVisible=(r,visible)=>{
 if(r.visual.visible===visible)return;
 r.visual.visible=visible;r.visual.traverse(n=>{if(n.isMesh)n.visible=visible});
};
function waitingSpot(zone,seed){
 const localX=clamp((seed%7-3)*.55,-zone.hx+.18,zone.hx-.18);
 return toWorld(zone,localX,zone.centerZ-zone.hz*.45);
}
function makeFootBall(THREE,scene){
 const g=new THREE.Group(),ball=new THREE.Mesh(new THREE.SphereGeometry(.16,12,9),new THREE.MeshStandardMaterial({color:0xf8f6ed,roughness:.54}));
 g.add(ball);ball.castShadow=true;
 for(let i=0;i<6;i++){
  const a=i*2.39996,y=1-2*(i+.5)/6,r=Math.sqrt(1-y*y);
  const mark=new THREE.Mesh(new THREE.CircleGeometry(.063,5),new THREE.MeshStandardMaterial({color:0x28323a,roughness:.65}));
  mark.position.set(Math.cos(a)*r,y,Math.sin(a)*r).multiplyScalar(.16);mark.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),mark.position.clone().normalize());g.add(mark);
 }
 g.position.y=.44;scene.add(g);return g;
}
export function createUrbanRuntime(THREE,{scene,cache,selectables,statusElement}){
 let last=null,lastScan=-Infinity,lastHud=-Infinity,elapsed=0,graph=new Map(),signature='',infrastructure='',items=[],owned=new Set(),obstacles=[];
 const vehicles=new Map(),people=new Map(),balls=new Map();let lastFlightId=null;
 const scratch=new THREE.Vector3(),inverse=new THREE.Quaternion();
 const trainGroups=new WeakMap();
 function reset(r,root){
  for(const g of trainGroups.get(root)||[]){g.position.set(0,0,0);g.rotation.set(0,0,0)}
  r.visual.position.set(0,0,0);r.visual.rotation.set(0,0,0);r.visual.scale.setScalar(1);rigVisible(r,true);
  for(const l of r.limbs)l.pivot.rotation.set(0,0,0);
  const cars=trainGroups.get(root);
  if(cars){cars[0].position.z=2.23/root.scale.z;cars[2].position.z=-2.23/root.scale.z}
 }
 function pose(root,r,anchor,p,options={}){
  const g=options.group||r.visual;
  inverse.copy(root.quaternion).invert();
  scratch.set(p.x-anchor.x,options.lift||0,p.z-anchor.z).applyQuaternion(inverse).divide(root.scale);
  g.position.copy(scratch);g.rotation.order='YXZ';g.rotation.set(options.tilt||0,p.angle-(anchor.angle||0),options.bank||0);g.scale.setScalar(options.scale||1);
  if(!r.human)return;
  rigVisible(r,options.visible!==false);
  const swing=options.step||0;
  for(let i=0;i<r.limbs.length;i++){
   const l=r.limbs[i],arm=i%2===1;
   l.pivot.rotation.x=options.seated?(arm?-.22:-1.23):options.swim?(arm?Math.sin(swing+l.sign*Math.PI)*1.18:Math.sin(swing*1.2)*.28*l.sign):Math.sin(swing)*(.48+(options.kick&&!arm?.36:0))*l.sign;
   l.pivot.rotation.z=options.swim&&arm?-.21*l.sign:0;
  }
  if(!options.swim&&!options.seated)g.position.y+=Math.abs(Math.sin(swing))*.023/root.scale.y;
 }
 function makeTrain(root,r){
  if(trainGroups.has(root))return trainGroups.get(root);
  const src=cache.get('city-train-v1')?.scene;
  if(!src)return [r.visual];
  const make=()=>{
   const g=new THREE.Group();
   for(const child of src.children)g.add(child.clone(true));
   root.add(g);g.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.userData.root=root;selectables.push(n)}});return g;
  };
  const a=[make(),r.visual,make()];trainGroups.set(root,a);return a;
 }
 function getItems(ctx){
  const arr=[];
  for(const [id,root] of ctx.placed){const p=ctx.game.positions[id];if(activeRoot(root,p)){const d=ctx.decor[id];arr.push({id,type:d?.buildingType??d?.model,root,...p})}}
  return arr;
 }
 function scan(ctx){
  const next=getItems(ctx),sig=JSON.stringify([next.map(p=>[p.id,p.type,p.x,p.z,p.angle]),ctx.game.layout]);
  owned=ctx.ownedCells();
  if(sig===signature){items=next;return}
  signature=sig;items=next;const infra=JSON.stringify([items.filter(p=>!isPedestrian(p.type)).map(p=>[p.id,p.type,p.x,p.z,p.angle]),ctx.game.layout]),rebuild=infra!==infrastructure;infrastructure=infra;
  if(rebuild){graph=buildTransportGraph(items);obstacles=[];
  const statics=new Set([...ctx.layoutObjects.values(),...ctx.beds.map(b=>b.soil),...ctx.placed.values()]);
  for(const o of statics){
   if(!o?.visible||!o.parent||getMobilityRig(o)?.vehicle||getMobilityRig(o)?.human||['street','grass'].includes(o.userData.cityKind)||o.userData.roadFootprint)continue;
   const b=mobilityBounds(o)||new THREE.Box3().setFromObject(o);if(!b.isEmpty())obstacles.push({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,maxY:b.max.y});
  }
  // Rebuild only on a genuine placement/rotation/removal, not per animation frame.
  // Restore rendered layout anchors before routing against newly edited streets.
  for(const p of items){const r=getMobilityRig(p.root);if(r&&(r.human||r.vehicle))reset(r,p.root)}
  for(const b of balls.values())scene.remove(b.mesh);balls.clear();vehicles.clear();people.clear();
  const signals=items.filter(p=>p.type==='city-traffic-light-v1'),airGroups=new Map();lastFlightId=null;
  for(const a of items){
   const spec=VEHICLE_SPEC[a.type],rig=getMobilityRig(a.root);
   if(!spec||!rig)continue;
   if(a.type==='city-train-v1')makeTrain(a.root,rig);
   const path=travelPath(graph,spec.family,a,{seed:Math.abs(a.id)%97});
   if(!path){reset(rig,a.root);continue}
   const stops=stopMarkers(path,items),junctions=spec.family==='road'?junctionMarkers(path,graph,signals):[];
   if(spec.family==='runway'){if(!flightFrame(path,a)){reset(rig,a.root);continue}const key=path.markers.map(m=>m.key).sort().join('|');if(!airGroups.has(key))airGroups.set(key,{path,stops,planes:[]});airGroups.get(key).planes.push({id:a.id,a,rig,spec,x:a.x,z:a.z});continue}
   const state=makeVehicleState(path,a,stops,spec);
   vehicles.set(a.id,{id:a.id,a,rig,path,spec,stops,junctions,state,passengers:[],arrival:0,pose:samplePath(path,state.s,state.dir),coaches:[],mode:'moving',blocked:0});
  }
  const city=items.filter(a=>!['runway','aircraft','transitStop'].includes(a.root.userData.cityKind)&&!isPedestrian(a.type)).map(a=>({x:a.x,z:a.z,height:obstacles.reduce((h,o)=>a.x>=o.minX&&a.x<=o.maxX&&a.z>=o.minZ&&a.z<=o.maxZ?Math.max(h,o.maxY):h,0)}));
  for(const group of airGroups.values()){
   for(const bay of makeFlightBays(group.path,group.stops,group.planes)){
    const a=group.planes.find(p=>p.id===bay.id),flight=makeFlightPlan(bay.frame,bay.bay,city),state=makeFlightState(flight);
    vehicles.set(a.id,{id:a.id,a:a.a,rig:a.rig,path:group.path,spec:a.spec,stops:group.stops,junctions:[],state,pose:state.pose,flight,passengers:[],arrival:0,coaches:[],mode:'boarding',blocked:0});
   }
  }
  }else{
   const byId=new Map(items.map(x=>[x.id,x]));
   for(const [id,p] of people){const a=byId.get(id);if(!a||a.root!==p.a.root||a.x!==p.a.x||a.z!==p.a.z||a.angle!==p.a.angle){if(p.vehicle!==null){const v=vehicles.get(p.vehicle);if(v)v.passengers=v.passengers.filter(x=>x!==id)}people.delete(id)}}
  }
  for(const a of items){
   if(!isPedestrian(a.type)||people.has(a.id))continue;
   const rig=getMobilityRig(a.root);if(!rig)continue;
   const c=contextAt(a,items,graph),seed=Math.abs(a.id)%10007;
   let p={x:a.x,z:a.z,angle:a.angle||0},mode=c.mode,path=null,s=0;
   if(mode==='sidewalk'){
    path=travelPath(graph,'road',a,{walk:true,seed});if(path){s=nearestDistance(path,a,a.angle);p=samplePath(path,s)}else mode='wander';
   }
   if(mode==='swim'||mode==='football'){
    if(!insideZone(c.zone,p))p={...zoneTarget(c.zone,seed),angle:a.angle||0};
   }
   if(mode==='transit')mode='waiting';
   if(mode==='station'||mode==='airport'){mode='terminal';c.zone={...c.zone,centerZ:c.zone.outerZ-.55,centerX:0,hz:.38,hx:c.zone.hx*.81};p={...zoneTarget(c.zone,seed),angle:a.angle||0}}
   const person={id:a.id,a,rig,context:c,mode,p,path,s,seed,step:0,target:null,retry:0,stopId:c.mode==='transit'?c.zone.id:null,slot:null,vehicle:null,cooldown:0,kick:0,side:0};
   if(mode==='waiting'){person.target=waitingSpot(c.zone,seed);if(!c.walkFrom)p={...person.target,angle:a.angle||0};person.p=p}
   people.set(a.id,person);
   if(mode==='football'&&!balls.has(c.zone.id)){
    const zone=c.zone,mesh=makeFootBall(THREE,scene);
    balls.set(zone.id,{zone,mesh,x:zone.x,z:zone.z,vx:0,vz:0,lastKick:-10,kicker:null,goals:0});
   }
  }
 }
 function getCoach(v,slot){
  if(v.spec.family==='rail')return v.coaches[Math.floor(slot/3)%3]||v.pose;
  return v.pose;
 }
 function door(v,slot,stop){
  const coach=getCoach(v,slot),local=toLocal(coach,stop.x,stop.z),side=local.x>=0?1:-1;
  return {...toWorld(coach,side*(v.spec.family==='runway'?.62:.49),v.spec.family==='rail'?0:.35),angle:coach.angle};
 }
 function drive(dt){
  // Every car sees the previous positions of all vehicles, not just those already
  // updated in this frame. Sequential reservations also prevent crossing conflicts.
  const air=[...vehicles.values()].filter(v=>v.flight),clearance=nextAirClearance(air,lastFlightId);
  for(const v of air){
   const before=v.state.phase,next=stepFlight(v.flight,v.state,dt,clearance===v.id);
   if(before==='holding'&&next.phase==='taxi-out')lastFlightId=v.id;
   if(next.flights>v.state.flights){v.arrival++;v.newArrival=true}
   v.state=next;v.pose=next.pose;v.mode=next.mode;
  }
  const active=[...vehicles.values()].filter(v=>!v.flight);
  const reservations=new Map(active.map(v=>[v.id,{id:v.id,...v.pose,family:v.spec.family,length:v.spec.length,width:v.spec.width}]));
  // Vehicles closest to a junction can clear it first; waiting vehicles stay put.
  active.sort((a,b)=>b.blocked-a.blocked||a.id-b.id);
  for(const v of active){
   const next=stepVehicle(v.path,v.state,v.spec,v.stops,v.junctions,elapsed,dt);
   const p=samplePath(v.path,next.s,next.dir),proposal={id:v.id,...p,family:v.spec.family,length:v.spec.length,width:v.spec.width};
   const safe=v.spec.family!=='road'||trafficClear(proposal,[...reservations.values()]);
   if(safe||next.s===v.state.s){
    v.blocked=0;v.state=next;v.pose=p;reservations.set(v.id,proposal);
    if(next.arrived!==null){v.arrival++;v.newArrival=true}
   }else{v.blocked+=dt;v.state={...v.state,arrived:null,departed:null,mode:'traffic'};}
   v.mode=v.state.mode;
   if(v.spec.family==='rail'){v.coaches=trainCoaches(v.path,v.state.s,v.state.dir)}
  }
  return [...reservations.values()];
 }
 function transit(dt){
  for(const v of vehicles.values()){
   const stop=items.find(p=>p.id===v.state.atStop);
   const station=stop&&v.state.wait>0;
   if(v.newArrival&&station){
    for(const id of [...v.passengers]){
     const p=people.get(id);if(!p)continue;
     if(p.mode==='seated'&&p.boardedArrival<v.arrival){
      p.mode='alighting';p.stopId=stop.id;p.context=contextAt({x:stop.x,z:stop.z},items,graph);
      p.p=door(v,p.slot,stop);p.target=waitingSpot(p.context.zone,p.seed);p.cooldown=elapsed+8;
     }
    }
   }
   v.newArrival=false;
   if(station&&v.state.wait>4){
    const capacity=v.spec.seats;
    let free=Array.from({length:capacity},(_,i)=>i).filter(i=>!v.passengers.some(id=>people.get(id)?.slot===i));
    for(const p of [...people.values()].filter(p=>p.mode==='waiting'&&p.stopId===stop.id&&p.cooldown<=elapsed).sort((a,b)=>dist(a.p,stop)-dist(b.p,stop))){
     if(!free.length)break;
     p.vehicle=v.id;p.slot=free.shift();p.mode='boarding';p.boardedArrival=v.arrival;p.target=null;p.readyAt=elapsed+(p.slot%3)*.32;v.passengers.push(p.id);
    }
   }
   for(const id of [...v.passengers]){
    const p=people.get(id);if(!p){v.passengers=v.passengers.filter(x=>x!==id);continue}
    if(p.mode==='boarding'){
     if(!station){p.mode='waiting';p.vehicle=null;p.slot=null;p.cooldown=elapsed+2;p.target=waitingSpot(p.context.zone,p.seed);v.passengers=v.passengers.filter(x=>x!==id);continue}
     if(elapsed<p.readyAt)continue;const dest=door(v,p.slot,stop),next=moveToward(p.p,dest,dt*1.8);const others=[...people.values()].filter(q=>q.id!==p.id&&q.mode!=='seated'&&q.mode!=='waiting').map(q=>({id:q.id,...q.p}));if(pedestrianClear({id:p.id,...next},others,.23)||dist(next,dest)<.29){p.p=next;p.step+=dt*9;}
     if(dist(p.p,dest)<.09){p.mode='seated';p.step=0;p.boardedArrival=v.arrival}
    }else if(p.mode==='seated'){
     const seat=boardSeat(getCoach(v,p.slot),p.slot%3,v.spec.family==='rail');p.p={x:seat.x,z:seat.z,angle:seat.angle};
    }else if(p.mode==='alighting'){
     p.p=moveToward(p.p,p.target,dt*1.7);p.step+=dt*9;
     if(dist(p.p,p.target)<.09){p.mode='waiting';p.vehicle=null;p.slot=null;p.step=0;v.passengers=v.passengers.filter(x=>x!==id)}
    }
   }
  }
 }
 function ballStep(dt){
  for(const b of balls.values()){
   const players=[...people.values()].filter(p=>p.mode==='football'&&p.context.zone.id===b.zone.id);
   const nearest=players.sort((a,c)=>dist(a.p,b)-dist(c.p,b))[0];
   if(nearest&&dist(nearest.p,b)<.63&&elapsed-b.lastKick>1.15){
    const local=toLocal(b.zone,b.x,b.z),goal=toWorld(b.zone,Math.sin(nearest.seed)*.7,nearest.seed%2?b.zone.hz:-b.zone.hz),u=dist(goal,b)||1;
    b.vx=(goal.x-b.x)/u*2.6;b.vz=(goal.z-b.z)/u*2.6;b.lastKick=elapsed;b.kicker=nearest.id;nearest.kick=elapsed+.45;
   }
   b.x+=b.vx*dt;b.z+=b.vz*dt;const friction=Math.pow(.67,dt);b.vx*=friction;b.vz*=friction;
   const local=toLocal(b.zone,b.x,b.z),x=clamp(local.x,-b.zone.hx+.15,b.zone.hx-.15),z=clamp(local.z,-b.zone.hz+.15,b.zone.hz-.15);
   if(x!==local.x||z!==local.z){const q=toWorld(b.zone,x,z);b.x=q.x;b.z=q.z;if(z!==local.z&&Math.abs(x)<.8){b.goals++;b.x=b.zone.x;b.z=b.zone.z;b.vx=0;b.vz=0}else{b.vx*=-.55;b.vz*=-.55}}
   b.mesh.position.set(b.x,b.zone.lift+.16,b.z);b.mesh.rotation.x+=Math.hypot(b.vx,b.vz)*dt*4;
  }
 }
 function movePeople(dt,roadTraffic){
  const active=[...people.values()];
  const reserved=new Map(active.filter(p=>!['seated','boarding','alighting'].includes(p.mode)).map(p=>[p.id,{id:p.id,...p.p}]));
  for(const p of active){
   if(['seated','boarding','alighting'].includes(p.mode))continue;
   const prev=p.p,zone=p.context.zone;
   let next=prev,speed=p.a.type.includes('elder')?.72:p.a.type.includes('child')?1.4:1.08;
   if(p.mode==='sidewalk'&&p.path){
    const ns=mod(p.s+dt*speed,p.path.length),target=samplePath(p.path,ns),others=[...reserved.values()];
    if(pedestrianClear({id:p.id,...target},others,.39)){next=target;p.s=ns;p.side=lerp(p.side,0,.18)}
    else{
     // A narrow sidewalk has distinct directions; shift a little to yield
     // before following the longitudinal route again.
     const r={x:Math.cos(target.angle),z:-Math.sin(target.angle)};
     for(const sign of [p.seed%2?1:-1,p.seed%2?-1:1]){
      const q={x:target.x+r.x*sign*.18,z:target.z+r.z*sign*.18,angle:target.angle};
      if(pedestrianClear({id:p.id,...q},others,.36)){next=q;p.s=ns;p.side=sign*.18;break}
     }
    }
   }else if(p.mode==='swim'||p.mode==='football'||p.mode==='terminal'||p.mode==='wander'||p.mode==='waiting'){
    if(p.mode==='swim')speed=.93;
    if(p.mode==='football'){
     speed=2.0;const ball=balls.get(zone.id);
     if(ball&&(!p.target||elapsed>=p.retry)){
      const local=toLocal(zone,ball.x,ball.z),offset=(p.seed%3-1)*.72;
      p.target=toWorld(zone,clamp(local.x+offset,-zone.hx,zone.hx),clamp(local.z+(p.seed%2?.36:-.36),-zone.hz,zone.hz));p.retry=elapsed+.8;
     }
    }
    if(p.mode==='waiting'){p.target=waitingSpot(zone,p.seed);speed=1.12}
    if(!p.target&&elapsed>=p.retry){
     p.target=zone&&['swim','football','terminal'].includes(p.mode)?zoneTarget(zone,p.seed++):chooseWalkTarget(prev,p.a,owned,obstacles,p.seed++);
     p.retry=elapsed+.5;
    }
    if(p.target){
     if(dist(prev,p.target)<.06){if(p.mode!=='waiting')p.target=null}
     else{
      const desired=moveToward(prev,p.target,dt*speed);
      const ok=q=>pedestrianClear({id:p.id,...q},[...reserved.values()],p.mode==='swim'?.46:.39)&&
       (p.mode==='waiting'||(zone&&['swim','football','terminal'].includes(p.mode)?insideZone(zone,q):walkable(q.x,q.z,owned,obstacles)))&&
       (p.mode==='swim'||p.mode==='football'||p.mode==='terminal'||p.mode==='waiting'||!roadTraffic.some(v=>dist(v,q)<.64));
      if(ok(desired))next=desired;
      else{
       const a=desired.angle+(p.seed%2?1:-1)*Math.PI/2,q={x:prev.x+Math.sin(a)*speed*dt,z:prev.z+Math.cos(a)*speed*dt,angle:a};
       if(ok(q))next=q;else if(p.mode!=='waiting'){p.target=null;p.seed++;p.retry=elapsed+.25}
      }
     }
    }
   }
   if(dist(next,prev)>.001)p.step+=dt*(p.mode==='football'?14:p.mode==='swim'?7:9);else if(p.mode!=='swim')p.step=0;
   // Smooth body direction while retaining the exact constrained path.
   next={...next,angle:prev.angle+clamp(angleDiff(next.angle,prev.angle),-dt*9,dt*9)};
   p.p=next;reserved.set(p.id,{id:p.id,...next});
  }
 }
 function render(){
  for(const v of vehicles.values()){
   const lift=v.spec.family==='rail'?.20:v.spec.family==='runway'?.10:.055;
   if(v.spec.family==='rail'){
    const cars=makeTrain(v.a.root,v.rig);for(let i=0;i<cars.length;i++)pose(v.a.root,v.rig,v.a,v.coaches[i]||v.pose,{group:cars[i],lift});
   }else if(v.flight)pose(v.a.root,v.rig,v.a,v.pose,{lift:v.pose.y,tilt:v.pose.pitch,bank:v.pose.bank});
   else pose(v.a.root,v.rig,v.a,v.pose,{lift});
  }
  for(const p of people.values()){
   const v=vehicles.get(p.vehicle),zone=p.context.zone;
   if(p.mode==='seated'&&v){
    if(v.spec.family==='rail')pose(p.a.root,p.rig,p.a,p.p,{lift:.38,scale:.52,seated:true});
    else pose(p.a.root,p.rig,p.a,p.p,{visible:false,scale:.5});
    continue;
   }
   if(p.mode==='swim')pose(p.a.root,p.rig,p.a,p.p,{lift:zone.lift+.05+Math.sin(elapsed*4+p.seed)*.035,tilt:Math.PI/2,scale:.90,step:p.step,swim:true});
   else pose(p.a.root,p.rig,p.a,p.p,{lift:p.mode==='football'||p.mode==='terminal'?zone.lift:p.mode==='waiting'?zone.lift:p.mode==='boarding'||p.mode==='alighting'?.16:.045,step:p.step,kick:p.kick>=elapsed});
  }
  for(const a of items)if(a.type==='city-traffic-light-v1'){const rig=getMobilityRig(a.root);if(rig)light(rig,intersectionPhase(elapsed,a.angle))}
 }
 function hud(now){
  if(!statusElement||now-lastHud<300)return;lastHud=now;
  if(!vehicles.size&&!people.size){statusElement.textContent='';return}
  const count=family=>[...vehicles.values()].filter(v=>v.spec.family===family).length;
  function transitLabel(family,label){
   const list=[...vehicles.values()].filter(v=>v.spec.family===family),waiting=list.find(v=>v.state.wait>0),pass=list.reduce((n,v)=>n+v.passengers.filter(id=>people.get(id)?.mode==='seated').length,0);
   const airborne=family==='runway'?list.find(v=>v.flight&&!['boarding','holding'].includes(v.state.phase)):null;
   const airLabel=airborne?({'taxi-out':'Ra đường băng',takeoff:'Cất cánh',climb:'Đang lên cao',cruise:'Bay quanh thành phố',approach:'Tiếp cận',landing:'Hạ cánh','taxi-in':'Về cổng'}[airborne.mode]||'Đang bay'):list.some(v=>v.mode==='holding')?'Chờ đường băng':null;
   return label+' '+(family==='rail'?'3 toa · ':'')+(airLabel||(waiting?'Đón khách '+Math.ceil(waiting.state.wait)+'s':'Đang chạy'))+' · '+pass+' khách';
  }
  const active=[...people.values()];
  statusElement.textContent='🚗 '+count('road')+' xe · 🚶 '+active.length+' người · '+active.filter(p=>p.mode==='swim'||p.mode==='football').length+' thể thao | '+transitLabel('road','🚌')+' | '+transitLabel('rail','🚆')+' | '+transitLabel('runway','✈');
 }
 function update(ctx){
  const now=ctx.now,dt=last===null?0:Math.min(.14,Math.max(0,(now-last)/1000));last=now;
  if(now-lastScan>550){
   if(items.length||Object.entries(ctx.game.buildingIds||{}).some(([id,t])=>ctx.placed.has(Number(id))&&(VEHICLE_SPEC[t]||isPedestrian(t)||t==='city-traffic-light-v1')))scan(ctx);
   lastScan=now;
  }
  if(!items.length){if(statusElement?.textContent)statusElement.textContent='';return}
  if(ctx.paused){
   for(const a of items){const r=getMobilityRig(a.root);if(r&&(r.vehicle||r.human))reset(r,a.root)}return;
  }
  // Small simulation substeps maintain separation even at a modest phone FPS.
  for(let left=dt;left>1e-5;){const step=Math.min(.045,left);elapsed+=step;const traffic=drive(step);transit(step);ballStep(step);movePeople(step,traffic);left-=step}
  render();hud(now);
 }
 function diagnostics(){
  return {time:elapsed,vehicles:[...vehicles.values()].map(v=>({id:v.id,type:v.a.type,pose:v.pose,mode:v.state.mode,wait:v.state.wait,stop:v.state.atStop,arrival:v.arrival,coaches:v.coaches,flight:v.flight?{phase:v.state.phase,flights:v.state.flights,altitude:v.pose.y}:null,passengers:v.passengers.map(id=>({id,mode:people.get(id)?.mode}))})),
   people:[...people.values()].map(p=>({id:p.id,type:p.a.type,mode:p.mode,p:p.p,stop:p.stopId,vehicle:p.vehicle})),
   balls:[...balls.values()].map(b=>({x:b.x,z:b.z,kicks:b.lastKick,goals:b.goals})),
  };
 }
 return {update,diagnostics};
}
