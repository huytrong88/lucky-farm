// Tractor automation is intentionally transient: only completed tilling uses
// the regular plot state and existing account journal.
export const TRACTOR_MODEL='farm-tractor-and-hay-trailer';
export const TRACTOR_WORK_MS=1000;
export const TRACTOR_SPEED=10;
const TILE=3;
export const tractorCell=(x,z)=>Math.floor(x/TILE)+','+Math.floor(z/TILE);
export function tractorCellCenter(key){
  const [x,z]=key.split(',').map(Number);
  return {x:x*TILE+TILE/2,z:z*TILE+TILE/2};
}
export function tractorEligible(game,beds,k,manualPlot=null){
  return Number.isInteger(k)&&k>=0&&k<game.plots.length&&
    game.plots[k]==null&&!game.tilled?.[k]&&
    !game.layout?.['plot-'+k]?.stored&&beds[k]?.soil?.visible===true&&k!==manualPlot;
}
export function tractorPlotQueue(game,beds,manualPlot=null){
  return game.plots.flatMap((_,k)=>tractorEligible(game,beds,k,manualPlot)?[k]:[]);
}
export function tractorBlockedBox(blocked,box,margin=1.1){
  // Block cells whose centers would put the working tractor too close to
  // an obstacle. A three-metre grid cell remains navigable next to a crop.
  const minX=Math.ceil((box.min.x-margin-TILE/2)/TILE);
  const maxX=Math.floor((box.max.x+margin-TILE/2)/TILE);
  const minZ=Math.ceil((box.min.z-margin-TILE/2)/TILE);
  const maxZ=Math.floor((box.max.z+margin-TILE/2)/TILE);
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++)blocked.add(x+','+z);
}
function search(owned,blocked,from){
  const start=tractorCell(from.x,from.z);
  if(!owned.has(start))return null;
  const parent=new Map([[start,null]]),dist=new Map([[start,0]]),queue=[start];
  for(let i=0;i<queue.length;i++){
    const key=queue[i],[x,z]=key.split(',').map(Number);
    for(const next of [x+1+','+z,x-1+','+z,x+','+(z+1),x+','+(z-1)]){
      if(!owned.has(next)||blocked.has(next)||parent.has(next))continue;
      parent.set(next,key);dist.set(next,dist.get(key)+1);queue.push(next);
    }
  }
  return {start,parent,dist};
}
function trail(map,from,to){
  const goal=tractorCell(to.x,to.z);
  if(!map.parent.has(goal))return null;
  const cells=[];for(let k=goal;k!==map.start;k=map.parent.get(k))cells.unshift(k);
  const points= cells.length?[tractorCellCenter(map.start),...cells.map(tractorCellCenter)]:[];
  points.push({x:to.x,z:to.z});
  let previous=from;
  return points.filter(point=>{const moved=Math.hypot(point.x-previous.x,point.z-previous.z)>.03;previous=point;return moved});
}
export function tractorRoute(owned,blocked,from,to){
  const map=search(owned,blocked,from);
  if(!map||blocked.has(tractorCell(to.x,to.z)))return null;
  return trail(map,from,to);
}
export function nearestTractorTarget(owned,blocked,from,targets){
  const map=search(owned,blocked,from);if(!map)return null;
  let best=null,bestDist=Infinity;
  for(const target of targets){
    const key=tractorCell(target.x,target.z);
    const dist=map.dist.get(key);
    if(blocked.has(key)||dist===undefined)continue;
    if(dist<bestDist||(dist===bestDist&&(!best||target.k<best.k))){best=target;bestDist=dist}
  }
  return best?{k:best.k,route:trail(map,from,best)}:null;
}
export function tractorWorkReady(start,now){
  return Number.isFinite(start)&&Number.isFinite(now)&&now-start>=TRACTOR_WORK_MS;
}
export function completeTractorPlot(game,beds,k,manualPlot,apply){
  if(!tractorEligible(game,beds,k,manualPlot))return false;
  apply(k);
  return !!game.tilled[k]&&game.plots[k]==null;
}
