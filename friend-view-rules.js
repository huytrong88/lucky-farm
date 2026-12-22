import {modernBuilding} from './modern-building-catalog.js';
// Convert a saved farm into a strictly visual, bounded snapshot. This function
// never mutates that save or returns inventory, wallets, credentials or journals.
import {advanceCropWithRain} from './weather-rules.js';
import {advanceAnimalProgress,chickenModel,animalProgressInfo} from './farm-rules.js';
export const VISIT_VERSION=1;
export const MAX_FRIENDS=100;
export const FRIEND_PAGE_SIZE=10;
export const CROPS=[
 ['Ngô','corn-growth-stages',300000],['Dâu','strawberry-growth-stages',1500000],
 ['Cà chua','tomato-plant-growth-stages',2700000],['Cà rốt','carrot-growth-stages',600000],
 ['Lúa mì','wheat-growth-stages',120000],['Hướng dương','sunflower-growth-stages',5400000],
 ['Dưa hấu','watermelon-growth-stages',7200000],['Bí ngô','pumpkin-growth-stages',14400000],
 ['Việt quất','blueberry-bush-stages',21600000],['Táo','apple-tree-growth-stages',28800000]
];
const BUILDINGS=[
 ['Cây ăn quả','low-poly-fruit-trees',3,-23,0],['Tổ ong','low-poly-beehive-set',2,-23,3],['Xe thu hoạch','harvest-wheelbarrow',2,-23,9],
 ...[['Nhà kho chính','red-gambrel-barn',8],['Kho ngũ cốc','low-poly-grain-silo',3],['Máy cày','farm-tractor-and-hay-trailer',6],['Nhà kính','garden-greenhouse',6],['Chuồng gà','low-poly-chicken-coop',5],['Chuồng bò','garden-greenhouse',5],['Quầy hạt giống','seed-shop-counter',3],['Trạm nước','farm-water-pump',2],['Thùng nông sản','farm-produce-crates',3],['Ao vịt','low-poly-duck-pond',8],['Hàng rào','wooden-fence-kit',2.2],['Cừu trang trí','chunky-cloud-sheep',2.1],['Lợn trang trí','chunky-pig-with-apples',2.2]].map(([name,model,w],i)=>[name,model,w,18,-18+i*3])
];
const TREES=['Cam','Chanh vàng','Đào','Anh đào','Táo'];
const FARM=[['Gà','farm-hen',.65],['Bò','chunky-low-poly-cow',2],['Cừu','chunky-cloud-sheep',2],['Vịt','farm-duck',.65],['Tổ ong','low-poly-beehive-set',3],['Chuồng gà','farm-coop',5],['Hồ vịt','low-poly-duck-pond',8]];
const ROADS=[
 ['path-tile-stra','path-tile','path-tile-t','path-tile-cros','path-tile-end'],
 ['path-tile-co-stra','path-tile-custom','path-tile-co-t','path-tile-co-cros','path-tile-co-end']
];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const goodCoord=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=2000;
const validPos=p=>p&&goodCoord(p.x)&&goodCoord(p.z);
const angle=a=>Number.isFinite(a)?a%(2*Math.PI):0;
const index=(v,len)=>Number.isInteger(v)&&v>=0&&v<len;
const safeObject=o=>o&&typeof o==='object'&&!Array.isArray(o)?o:{};
const getOwn=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
const fraction=n=>Number.isFinite(n)?clamp(n,0,1):0;
const MAX_CELLS=2000,MAX_OBJECTS=1200;
function landCells(land){
 const out=new Set(),push=(x,z)=>{if(Number.isInteger(x)&&Number.isInteger(z)&&Math.abs(x)<=666&&Math.abs(z)<=666&&out.size<MAX_CELLS)out.add(x+','+z)};
 if(Array.isArray(land?.cells))for(const key of land.cells.slice(0,MAX_CELLS*2)){if(typeof key!=='string'||!/^[-]?\d{1,4},[-]?\d{1,4}$/.test(key))continue;const [x,z]=key.split(',').map(Number);push(x,z)}
 if(!out.size){
  const l=land||{},bounds=[l.left,l.right,l.top,l.bottom];
  const [left,right,top,bottom]=bounds.every(goodCoord)&&l.right>l.left&&l.bottom>l.top?bounds:[-15,15,-15,15];
  // Do not expand unbounded corrupt legacy rectangles.
  for(let x=Math.floor(left/3);x<Math.ceil(right/3)&&out.size<MAX_CELLS;x++)for(let z=Math.floor(top/3);z<Math.ceil(bottom/3)&&out.size<MAX_CELLS;z++)push(x,z)
 }
 return [...out].map(k=>k.split(',').map(Number));
}
function cropFraction(p,now,d,rainSince){
 const stamp=n=>Number.isFinite(n)&&n>=0&&n<=now+7*86400000;
 if(!stamp(p.at))return 0;
 const v={at:Math.min(now,p.at),growth:Number.isFinite(p.growth)?clamp(p.growth,0,d):undefined,last:stamp(p.last)?Math.min(now,p.last):undefined,dryAt:stamp(p.dryAt)?p.dryAt:undefined,pestAt:stamp(p.pestAt)?p.pestAt:null,pest:p.pest===true,fed:p.fed===true};
 if(v.growth===undefined||v.last===undefined||v.dryAt===undefined){v.growth=undefined;v.last=v.at}
 return fraction(advanceCropWithRain(v,now,d,stamp(rainSince)?rainSince:now,true,()=>1).fraction);
}
const roadKey=(x,z)=>Math.round(x*1000)+','+Math.round(z*1000);
function roadShape(p,tiles,kind){
 let mask=0;[[0,3],[3,0],[0,-3],[-3,0]].forEach(([x,z],k)=>{if(tiles.has(roadKey(p.x+x,p.z+z)))mask|=1<<k});
 for(const [piece,base] of [[4,1],[0,5],[1,3],[2,11],[3,15]]){
  let m=base;for(let q=0;q<4;q++){if(m===mask)return {model:ROADS[kind][piece],angle:q*Math.PI/2};m=((m<<1)|(m>>3))&15}
 }
 return {model:ROADS[kind][0],angle:0};
}
export function projectFarm(state,now=Date.now()){
 if(!state||!Array.isArray(state.plots))throw Error('Nông trại chưa có dữ liệu');
 const layout=safeObject(state.layout),positions=safeObject(state.positions),tilled=safeObject(state.tilled),
  farmIds=safeObject(state.farmIds),orchardIds=safeObject(state.orchardIds),buildingIds=safeObject(state.buildingIds),roadTypes=safeObject(state.roadTypes);
 const plots=[];let truncated=false;
 for(let i=0;i<state.plots.length;i++){
  const pos=getOwn(layout,'plot-'+i);if(pos?.stored)continue;
  const p=state.plots[i],def=CROPS[p?.type],position=validPos(pos)?pos:{x:-7.5+Math.floor(i/3)*3,z:-1.5+i%3*3,angle:0};
  let crop=null;
  if(index(p?.type,CROPS.length)&&def&&Number.isFinite(p.at)){
   const d=Number.isFinite(p.duration)&&p.duration>0?clamp(p.duration,1000,7*86400000):def[2];
   crop={type:p.type,name:def[0],progress:cropFraction(p,now,d,state.events?.rainSince)};
  }
  if(plots.length>=MAX_OBJECTS){truncated=true;break}
  if(validPos(position))plots.push({x:position.x,z:position.z,angle:angle(position.angle),tilled:tilled[i]===true,crop});
 }
 const ids=[...new Set((Array.isArray(state.decor)?state.decor:[]).filter(Number.isSafeInteger))];
 const roadIds=new Set((Array.isArray(state.roadIds)?state.roadIds:[]).filter(Number.isSafeInteger));
 const roads=new Set(),homes=new Map();
 for(const id of ids){const p=getOwn(positions,id);if(!p||p.stored||!validPos(p))continue;if(roadIds.has(id))roads.add(roadKey(p.x,p.z))}
 for(const id of ids){const p=getOwn(positions,id);if(!p||!Number.isSafeInteger(p.home))continue;const a=homes.get(p.home)||[];a.push(id);homes.set(p.home,a)}
 const objects=[];
 for(const id of ids){
  const p=getOwn(positions,id);if(p?.stored)continue;
  let def,entry,position=p;
  if(roadIds.has(id)){
   if(!validPos(p))continue;const k=roadTypes[id]===1?1:0;
   entry={kind:'road',name:k?'Đường đá':'Đường đất',width:3,...roadShape(p,roads,k)};
  }else if(index(getOwn(farmIds,id),FARM.length)){
   const k=farmIds[id];def=FARM[k];if(!validPos(p))continue;
   const time=n=>Number.isFinite(n)&&n>=0&&n<=now+7*86400000?n:0;const elapsed=n=>Number.isFinite(n)&&n>=0?Math.min(n,7*86400000):0;const animal={age:elapsed(p.age),progress:elapsed(p.progress),last:time(p.last),food:time(p.food),water:time(p.water),male:p.male===true,stored:false};if(k<5){
    advanceAnimalProgress(animal,k,now);
    const info=animalProgressInfo(animal,k);
    entry={kind:'animal',name:k===0?(info.chick?'Gà con':animal.male?'Gà trống':'Gà mái'):def[0],model:k===0?chickenModel(animal):def[1],width:def[2],progress:fraction(info.fraction)};
   }else entry={kind:'building',name:def[0],model:def[1],width:def[2]};
   if(Number.isSafeInteger(p.home)&&k<4){
    const h=getOwn(positions,p.home),n=homes.get(p.home)?.indexOf(id)??-1;
    if(validPos(h)&&!h.stored&&n>=0){const x=(n%3-1)*.85,z=1+Math.floor(n/3)*.85,a=angle(h.angle);position={...p,x:h.x+x*Math.cos(a)+z*Math.sin(a),z:h.z-x*Math.sin(a)+z*Math.cos(a)}}
   }
  }else if(index(getOwn(orchardIds,id),TREES.length)){
   const k=orchardIds[id];if(!validPos(p))continue;
   entry={kind:'tree',name:TREES[k],model:'orchard-'+k,width:3,tree:k,progress:fraction((now-(Number.isFinite(p.treeAt)?p.treeAt:now))/(6*3600000)),mature:p.mature===true};
  }else{
   const mapped=getOwn(buildingIds,id),k=mapped??id,modern=id<=-(2**40)?modernBuilding(mapped):null;if(modern)def=[modern.name,modern.model,modern.w,modern.x,modern.z];else{if(!index(k,BUILDINGS.length))continue;def=BUILDINGS[k]}
   position=validPos(p)?p:{x:def[3],z:def[4],angle:0};
   entry={kind:'building',name:def[0],model:def[1],width:def[2]};
  }
  if(!validPos(position))continue;
  if(objects.length>=MAX_OBJECTS){truncated=true;break}
  objects.push({...entry,x:position.x,z:position.z,angle:entry.angle??angle(position.angle)});
 }
 return {version:VISIT_VERSION,land:landCells(state.land),plots,objects,truncated:truncated||Array.isArray(state.land?.cells)&&state.land.cells.length>MAX_CELLS};
}
