// Deterministic route topology and runtime movement. State is visual only; saved
// coordinates always remain the user's placement anchors.
const DELTAS=[[0,-3],[3,0],[0,3],[-3,0]];
const PORTS={
 'city-road-straight-v1':[0,2],'city-road-turn-v1':[0,1],
 'city-road-t-v1':[0,1,3],'city-road-cross-v1':[0,1,2,3],'city-road-end-v1':[0],
 'city-runway-v1':[0,2],'city-rail-straight-v1':[0,2],'city-rail-turn-v1':[0,1],
};
export const routeFamily=type=>typeof type!=='string'?null:type.startsWith('city-road-')?'road':type==='city-runway-v1'?'runway':type.startsWith('city-rail-')?'rail':null;
export const vehicleFamily=type=>['city-car-v1','city-bus-v1'].includes(type)?'road':type==='city-plane-v1'?'runway':type==='city-train-v1'?'rail':null;
export const isPedestrian=type=>typeof type==='string'&&type.startsWith('city-person-');
export const isMobilityTile=type=>!!routeFamily(type)||type==='city-grass-v1';
export const mobilityOverlap=(a,b)=>[['runway','aircraft'],['rail','train'],['grass','pedestrian'],['street','pedestrian']].some(([x,y])=>a===x&&b===y||a===y&&b===x);
const qturn=a=>(Math.round((Number(a)||0)/(Math.PI/2))%4+4)%4;
// Three.js yaw turns world north (-Z) toward west (-X).
export function routePorts(type,angle){return (PORTS[type]||[]).map(p=>(p-qturn(angle)+4)%4)}
const key=(x,z)=>Math.round((x-1.5)/3)+','+Math.round((z-1.5)/3);
export function buildTransportGraph(items){
 const graph=new Map();
 for(const p of items){
  const family=routeFamily(p.type);
  if(!family||p.stored||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue;
  const k=key(p.x,p.z),x=Math.round((p.x-1.5)/3)*3+1.5,z=Math.round((p.z-1.5)/3)*3+1.5;
  if(Math.abs(p.x-x)>.05||Math.abs(p.z-z)>.05)continue;
  graph.set(family+':'+k,{x,z,key:family+':'+k,family,ports:routePorts(p.type,p.angle),links:[]});
 }
 for(const n of graph.values())for(const port of n.ports){
  const [dx,dz]=DELTAS[port],other=graph.get(n.family+':'+key(n.x+dx,n.z+dz));
  if(other?.ports.includes((port+2)%4))n.links.push(other.key);
 }
 return graph;
}
export function routeAt(graph,family,x,z){
 const n=graph.get(family+':'+key(x,z));if(!n)return null;
 const dx=x-n.x,dz=z-n.z;
 const half=family==='road'?1.03:family==='rail'?1.14:1.5;
 if(Math.abs(dx)<=half&&Math.abs(dz)<=half)return n;
 for(const port of n.ports){
  const [vx,vz]=DELTAS[port],along=(dx*vx+dz*vz)/3,lateral=Math.abs(dx*vz-dz*vx)/3;
  if(along>=0&&along<=1.51&&lateral<=half)return n;
 }
 return null;
}
function nextNode(graph,node,prev,angle,seed){
 const available=node.links.filter(k=>k!==prev);
 if(!available.length)return node.links[0]||null;
 if(!prev&&Number.isFinite(angle)){
  const dx=Math.sin(angle),dz=Math.cos(angle);
  return available.slice().sort((a,b)=>{
   const v=graph.get(a),w=graph.get(b);
   return (w.x-v.x)*dx+(w.z-v.z)*dz;
  })[0];
 }
 return available[Math.abs(seed)%available.length];
}
export function initialRoute(graph,family,anchor,seed=0){
 const n=routeAt(graph,family,anchor.x,anchor.z);
 if(!n||!n.links.length)return null;
 const next=nextNode(graph,n,null,anchor.angle,seed);
 return {family,from:n.key,to:next,progress:0,seed,visits:0};
}
export function routePosition(graph,s){
 const a=graph.get(s.from),b=graph.get(s.to);
 if(!a||!b||!a.links.includes(b.key))return null;
 const dx=(b.x-a.x)/3,dz=(b.z-a.z)/3;
 const lane=s.family==='road'?.45:0;
 // Lane eases to center on approach to every junction, allowing connected turns.
 const edge=Math.min(1,s.progress/.22,(1-s.progress)/.22),offset=lane*Math.max(0,edge);
 return {x:a.x+(b.x-a.x)*s.progress+dz*offset,z:a.z+(b.z-a.z)*s.progress-dx*offset,angle:Math.atan2(dx,dz)};
}
export function advanceRoute(graph,s,distance,allowEntry=()=>true){
 if(!routePosition(graph,s))return null;
 const out={...s};
 let left=Math.max(0,Math.min(6,distance));
 for(let i=0;left>1e-6&&i<4;i++){
  const a=graph.get(out.from),b=graph.get(out.to);if(!a||!b)return null;
  const remain=(1-out.progress)*3;
  if(!allowEntry(b,out)&&out.progress<=.700001){
   out.progress=Math.min(.70,out.progress+left/3);return out;
  }
  if(left<remain){out.progress+=left/3;return out}
  left-=remain;out.progress=0;out.visits++;
  const next=nextNode(graph,b,a.key,null,out.seed+out.visits);
  if(!next){out.progress=1;return out}
  out.from=b.key;out.to=next;
 }
 return out;
}
export function signalPhase(seconds,offset=0){
 const t=((seconds+offset)%13+13)%13;
 return t<6?'green':t<8?'yellow':'red';
}
export function walkable(x,z,owned,obstacles,r=.23){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 for(const u of [x-r,x+r])for(const v of [z-r,z+r])if(!owned.has(Math.floor(u/3)+','+Math.floor(v/3)))return false;
 return !obstacles.some(b=>x+r>b.minX&&x-r<b.maxX&&z+r>b.minZ&&z-r<b.maxZ);
}
export function chooseWalkTarget(current,anchor,owned,obstacles,seed){
 // Try local paths, not teleportation; entire straight segment is checked.
 for(let n=0;n<16;n++){
  const a=(seed*.61803398875+n*.38196601125)*Math.PI*2,d=1.1+(n%4)*.5;
  const x=current.x+Math.sin(a)*d,z=current.z+Math.cos(a)*d;
  if(Math.hypot(x-anchor.x,z-anchor.z)>6)continue;
  let ok=true;
  for(let t=.2;t<=1.001;t+=.2)if(!walkable(current.x+(x-current.x)*t,current.z+(z-current.z)*t,owned,obstacles)){ok=false;break}
  if(ok)return {x,z};
 }
 return null;
}
