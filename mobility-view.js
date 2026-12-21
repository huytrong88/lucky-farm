import {buildTransportGraph,routeAt,routeFamily,vehicleFamily,isPedestrian,initialRoute,routePosition,advanceRoute,signalPhase,walkable,chooseWalkTarget} from './mobility-rules.js';

// Render-only child transforms keep editing, collision footprints, and all saved
// positions anchored to the original placed object.
const rigs=new WeakMap();
export const getMobilityRig=root=>rigs.get(root);
export function mobilityBounds(root){
 const r=rigs.get(root);if(!r)return null;
 root.updateMatrixWorld(true);return r.bounds.clone().applyMatrix4(root.matrixWorld);
}
export function prepareMobilityModel(THREE,root,def){
 const type=def.buildingType||def.model,vehicle=vehicleFamily(type),human=isPedestrian(type),signal=type==='city-traffic-light-v1';
 if(!vehicle&&!human&&!signal)return;
 root.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(root).applyMatrix4(root.matrixWorld.clone().invert());
 const visual=new THREE.Group();for(const child of [...root.children])visual.add(child);root.add(visual);
 const r={type,vehicle,human,signal,visual,bounds,limbs:[],lights:[],phase:null};
 rigs.set(root,r);
 if(signal){
  const names={red:'red',yellow:'yellow',leaf:'green'};
  visual.traverse(mesh=>{
   if(!mesh.isMesh||Array.isArray(mesh.material)||!names[mesh.material?.name])return;
   mesh.material=mesh.material.clone();r.lights.push({mesh,phase:names[mesh.material.name],color:mesh.material.color.clone()});
  });
 }
 if(human){
  // Existing GLB materials are authored per leg and arm so the pivot can
  // articulate each limb without affecting other instances or materials.
  root.updateMatrixWorld(true);
  const scale=type.includes('child')?.70:type.includes('woman')?.94:type.includes('dress')?.93:type.includes('elder')?.89:1;
  for(const [side,sign] of [['left',-1],['right',1]])for(const [part,y] of [['leg',.62],['arm',.98]]){
   const meshes=[];visual.traverse(n=>{if(n.isMesh&&(n.material?.name===side+'-'+part||part==='leg'&&n.material?.name===side+'-shoe'))meshes.push(n)});
   if(!meshes.length)continue;
   const pivot=new THREE.Group();pivot.position.set((part==='leg'?.116:.205)*sign*scale,y*scale,0);visual.add(pivot);root.updateMatrixWorld(true);
   for(const mesh of meshes)pivot.attach(mesh);
   r.limbs.push({pivot,sign:part==='arm'?-sign:sign});
  }
 }
 root.updateMatrixWorld(true);
}
export function light(r,phase){
 if(r.phase===phase)return;r.phase=phase;
 for(const l of r.lights){const active=l.phase===phase;l.mesh.material.color.copy(l.color).multiplyScalar(active?1:.12);l.mesh.material.emissive.copy(l.color);l.mesh.material.emissiveIntensity=active?1.3:0;}
}
export function createMobilityRuntime(THREE){
 let last=null,graph=new Map(),lastScan=-Infinity,owned=new Set(),obstacles=[],signals=new Map(),states=new Map(),topology='',elapsed=0;
 const scratch=new THREE.Vector3(),inv=new THREE.Quaternion();
 const reset=r=>{r.visual.position.set(0,0,0);r.visual.rotation.set(0,0,0);for(const l of r.limbs)l.pivot.rotation.x=0};
 const pose=(root,r,anchor,p,lift=0,step=0)=>{
  // World delta → local frame, so rotating a stationary placement does not
  // rotate its travel route; all movement is kept out of persisted state.
  inv.copy(root.quaternion).invert();scratch.set(p.x-anchor.x,lift,p.z-anchor.z).applyQuaternion(inv).divide(root.scale);
  r.visual.position.copy(scratch);r.visual.rotation.y=p.angle-(anchor.angle||0);
  for(const l of r.limbs)l.pivot.rotation.x=Math.sin(step)*.49*l.sign;
  if(r.human)r.visual.position.y+=Math.abs(Math.sin(step))*.019/root.scale.y;
 };
 function scan({game,placed,decor,layoutObjects,beds,ownedCells}){
  const items=[],active=new Set();
  for(const [id,root] of placed){
   const p=game.positions[id];if(!p||p.stored||!root.visible)continue;
   const type=decor[id]?.buildingType||decor[id]?.model;items.push({...p,id,type});active.add(id);
  }
  const routes=items.filter(p=>routeFamily(p.type));
  const signature=JSON.stringify(routes.map(p=>[p.id,p.type,p.x,p.z,p.angle]));
  if(signature!==topology){graph=buildTransportGraph(routes);topology=signature;}
  owned=ownedCells();obstacles=[];
  const staticObjects=[...layoutObjects.values(),...beds.map(b=>b.soil),...placed.values()];
  for(const o of new Set(staticObjects)){
   if(!o?.visible||!o.parent||rigs.get(o)?.vehicle||rigs.get(o)?.human)continue;
   if(['street','grass'].includes(o.userData.cityKind)||o.userData.roadFootprint)continue;
   const b=mobilityBounds(o)||new THREE.Box3().setFromObject(o);
   if(!b.isEmpty())obstacles.push({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
  }
  signals=new Map();
  for(const p of items.filter(p=>p.type==='city-traffic-light-v1')){
   // Prefer a junction so two nearby lights regulate the same intersection.
   let nearest=null,dist=Infinity;
   for(const n of graph.values()){
    if(n.family!=='road')continue;
    const d=Math.hypot(n.x-p.x,n.z-p.z);
    if(d>2.45)continue;
    const score=d-(n.ports.length>2?.75:0);
    if(score<dist){nearest=n;dist=score}
   }
   if(nearest){const list=signals.get(nearest.key)||[];list.push(p.id);signals.set(nearest.key,list);}
  }
  for(const id of states.keys())if(!active.has(id))states.delete(id);
 }
 function update(ctx){
  const {now,game,placed,paused}=ctx;
  const dt=last===null?0:Math.min(.075,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;
  if(now-lastScan>650){scan(ctx);lastScan=now}
  // First update all lights. They continue changing when the layout editor is open.
  for(const [id,root] of placed){const r=rigs.get(root);if(r?.signal)light(r,signalPhase(elapsed));}
  if(paused){for(const root of placed.values()){const r=rigs.get(root);if(r&&(r.vehicle||r.human))reset(r)}return}
  const visibleVehicles=[];
  for(const [id,root] of placed){
   const r=rigs.get(root),a=game.positions[id];if(!r?.vehicle||!a||a.stored||!root.visible)continue;
   const sig=[a.x,a.z,a.angle].join(',');
   let s=states.get(id);
   if(!s||s.root!==root||s.sig!==sig){s={root,sig,route:initialRoute(graph,r.vehicle,a,Math.abs(id)%1009)};states.set(id,s)}
   if(!s.route||!routePosition(graph,s.route))s.route=initialRoute(graph,r.vehicle,a,Math.abs(id)%1009);
   if(!s.route){reset(r);continue}
   const speed=r.type==='city-bus-v1'?1.30:r.type==='city-car-v1'?1.9:r.vehicle==='rail'?1.85:2.4;
   const next=advanceRoute(graph,s.route,dt*speed,n=>r.vehicle!=='road'||!signals.has(n.key)||signalPhase(elapsed)==='green');
   if(next){
    const p=routePosition(graph,next);
    // Keep spacing for vehicles following one another; opposing road traffic
    // has separate lanes. Junction control is deliberately simple.
    const blocked=p&&visibleVehicles.some(v=>v.family===r.vehicle&&Math.cos(v.angle-p.angle)>.6&&Math.hypot(v.x-p.x,v.z-p.z)<(r.vehicle==='road'?1.65:2.15));
    if(!blocked)s.route=next;
   }
   const p=routePosition(graph,s.route);
   if(p){pose(root,r,a,p,r.vehicle==='rail'?.22:r.vehicle==='runway'?.10:.055);visibleVehicles.push({...p,family:r.vehicle});}
   else reset(r);
  }
  for(const [id,root] of placed){
   const r=rigs.get(root),a=game.positions[id];if(!r?.human||!a||a.stored||!root.visible)continue;
   const sig=[a.x,a.z,a.angle].join(',');
   let s=states.get(id);
   if(!s||s.root!==root||s.sig!==sig){s={root,sig,p:{x:a.x,z:a.z,angle:a.angle||0},target:null,seed:Math.abs(id)%1013,step:0,retry:0};states.set(id,s)}
   const p=s.p;
   if(!walkable(p.x,p.z,owned,obstacles)){reset(r);s.p={x:a.x,z:a.z,angle:a.angle||0};s.target=null;continue}
   if(!s.target&&elapsed>=s.retry){s.target=chooseWalkTarget(p,a,owned,obstacles,s.seed++);s.retry=elapsed+.6}
   let walking=false;
   if(s.target){
    const dx=s.target.x-p.x,dz=s.target.z-p.z,d=Math.hypot(dx,dz),speed=r.type.includes('elder')?.58:r.type.includes('child')?1.05:.85;
    if(d<.05)s.target=null;
    else{
     const step=Math.min(d,dt*speed),x=p.x+dx/d*step,z=p.z+dz/d*step;
     if(walkable(x,z,owned,obstacles)&&!visibleVehicles.some(v=>Math.hypot(v.x-x,v.z-z)<.9)){
      p.x=x;p.z=z;p.angle=Math.atan2(dx,dz);walking=true;s.step+=dt*8;
     }else{s.target=null;s.retry=elapsed+.25}
    }
   }
   pose(root,r,a,p,.025,walking?s.step:0);
  }
 }
 return {update};
}
