import {modernBuilding} from './modern-building-catalog.js';
// Stable IDs: numeric legacy claims are never reallocated.
export const farmDayAt=now=>Math.floor((now+25200000)/86400000);
export const periodId=(kind,now)=>kind==='day'?farmDayAt(now):Math.floor((farmDayAt(now)+3)/7);
export function ensurePeriod(state,kind,now,level){
  state.periods=state.periods||{};const id=periodId(kind,now);
  let p=state.periods[kind];
  if(!p||p.id!==id)state.periods[kind]=p={id,base:{...state.stats},claimed:[],missionV2:{level:null}};
  // Adopt the compact plan without resetting the baseline or paid claims.
  // An in-progress period receives the compact plan only once, at its current level.
  if(Number.isSafeInteger(level)&&level>=1){
    if(!p.missionV2){
      p.missionV2={level};
    }else if(p.missionV2.level===null)p.missionV2.level=level;
  }
  return p;
}
export function recordStat(state,key,n,now){
  ensurePeriod(state,'day',now);ensurePeriod(state,'week',now);
  state.stats[key]=(state.stats[key]||0)+n;
}
// Legacy IDs are used solely to recognize rewards already paid in the
// current period. The old reward table is deliberately no longer payable.
const OLD_KEYS=new Map([
 [0,'plant'],[1,'harvest'],[2,'sell'],['till','till'],['water','water'],['orders','order'],
 ['harvest-2','harvest'],['feed','feed'],['products','product'],['rain','rain'],
 ['fertilize','fertilize'],['spray','spray'],['plant-2','plant'],['fruit','fruit'],
 ['orders-2','order'],['sell-2','sell'],['harvest-3','harvest'],['product-2','product'],
 ['fruit-2','fruit'],['orders-3','order'],['sell-3','sell'],['harvest-4','harvest']
]);
// One reward per work category per period. No income, purchases or extra
// tier stacking; lock difficulty to the level at period start.
const MISSION_BANDS=[
 {lv:1,plant:5,harvest:5,till:5,water:2,feed:1,order:1,product:1,fruit:1,bonus:0},
 {lv:5,plant:8,harvest:8,till:8,water:3,feed:2,order:2,product:2,fruit:1,bonus:5},
 {lv:10,plant:12,harvest:12,till:12,water:4,feed:3,order:3,product:3,fruit:2,bonus:10},
 {lv:20,plant:18,harvest:18,till:18,water:6,feed:4,order:4,product:5,fruit:4,bonus:15},
 {lv:30,plant:24,harvest:24,till:24,water:8,feed:5,order:5,product:8,fruit:6,bonus:20}
];
const MISSION_TYPES={
 plant:['Gieo trồng đúng vụ','🌱','ô đã gieo',15,1],
 harvest:['Thu hoạch mùa vụ','🧺','lần thu hoạch',25,1],
 till:['Chuẩn bị đất canh tác','🪏','ô làm đất',10,1],
 water:['Chăm sóc cây trồng','💧','lần tưới',10,1],
 feed:['Chăm sóc đàn vật nuôi','🥣','lần cho ăn',15,2],
 order:['Giao hàng đúng hẹn','📦','đơn đã giao',20,1],
 product:['Sản phẩm chăn nuôi','🥚','sản phẩm',25,2],
 fruit:['Trái cây tươi','🍊','lần thu quả',25,5]
};
export function periodDefinitions(kind,level,p){
 const lv=p?.missionV2?.level??level,band=MISSION_BANDS.filter(d=>d.lv<=lv).at(-1)||MISSION_BANDS[0],weekly=kind==='week';
 const keys=weekly?['plant','harvest','till','order','product','fruit']:['plant','harvest','till','water','feed','order','product','fruit'];
 return keys.map(key=>{const [name,icon,unit,base,required]=MISSION_TYPES[key];return {id:'v2:'+key,key,name,icon,unit,goal:band[key]*(weekly?5:1),reward:(base+band.bonus)*(weekly?5:1),xp:weekly?40:10,lv:required}});
}
export const periodProgress=(state,p,d)=>Math.max(0,(state.stats[d.key]||0)-(p.base[d.key]||0));
export function periodClaimStatus(p,d){
 return p.claimed.includes(d.id)||p.claimed.some(id=>OLD_KEYS.get(id)===d.key)?'claimed':'open';
}
export function claimPeriod(state,kind,id,level,now,expectedPeriod){
 const p=ensurePeriod(state,kind,now,level);
 if(p.id!==expectedPeriod)return false;
 const d=periodDefinitions(kind,level,p).find(x=>x.id===id);
 if(!d||d.lv>level||periodClaimStatus(p,d)!=='open'||periodProgress(state,p,d)<d.goal)return false;
 p.claimed.push(id);state.coins+=d.reward;state.xp+=d.xp;return true;
}
// New rank IDs are separate from the retired individual achievements. Existing
// paid IDs stay in state.claimed; old rewards are not recalculated or revoked.
const XP_STEPS=[100,150,220,320,450,600,800,1050,1350,1700];
export function xpForLevel(level){
 let xp=0;for(let l=1;l<level;l++)xp+=XP_STEPS[l-1]??(1700+(l-10)*400);return xp;
}
const RANKS=[
 [5,'Mầm xanh khởi nghiệp',18,110,1,2,150,'🌱'],
 [10,'Người làm vườn tài ba',27,130,3,4,350,'🌿'],
 [15,'Chủ nông trại triển vọng',36,155,5,6,700,'🌾'],
 [20,'Điền chủ mùa vàng',45,185,8,8,1200,'🧺'],
 [25,'Nhà nông chuyên nghiệp',54,220,12,10,1800,'🏡'],
 [30,'Bậc thầy canh tác',63,260,16,12,2500,'🚜'],
 [35,'Điền trang thịnh vượng',72,300,20,15,3500,'🌳'],
 [40,'Nông trại kiểu mẫu',81,345,25,18,4800,'🏅'],
 [45,'Vương quốc nông sản',90,390,30,22,6200,'👑'],
 [50,'Huyền thoại Lucky Farm',99,450,40,26,8000,'🏆']
];
export const ACHIEVEMENTS=Object.freeze(RANKS.map(([lv,name,plots,land,trees,buildings,reward,icon])=>Object.freeze({id:'farm-rank:'+lv,lv,name,requirements:Object.freeze({xp:xpForLevel(lv),plots,land,trees,buildings}),reward,icon,xp:lv*4})));
export const FARM_METRICS=Object.freeze([['xp','XP tích lũy'],['plots','Ô ruộng đã đặt'],['land','Diện tích (ô)'],['trees','Cây ăn quả đã đặt'],['buildings','Công trình đã xây']]);
// Static functional building types: barn, silo, greenhouse, legacy coop,
// cattle shed, seed stall, water station, pond. Excludes machines, roads,
// fences, crates and decorative models. New animal housing uses farmIds 5/6.
const BUILDING_TYPES=new Set([3,4,6,7,8,9,10,12]);
export function farmCapacity(state){
 const land=state.land||{},cells=Array.isArray(land.cells)?new Set(land.cells.filter(s=>typeof s==='string'&&/^-?\d+,-?\d+$/.test(s))).size:null;
 const area=cells??([land.left,land.right,land.top,land.bottom].every(Number.isFinite)?Math.max(0,Math.ceil((land.right-land.left)/3))*Math.max(0,Math.ceil((land.bottom-land.top)/3)):100);
 const plots=(state.plots||[]).reduce((n,_,i)=>n+(state.layout?.['plot-'+i]?.stored?0:1),0);
 let trees=0,buildings=0;
 for(const id of new Set(state.decor||[])){
   const p=state.positions?.[id];if(!p||p.stored)continue;
   const tree=state.orchardIds?.[id],animal=state.farmIds?.[id],type=state.buildingIds?.[id]??id;
   if(Number.isInteger(tree)&&tree>=0&&tree<5){trees++;continue}
   if(animal!==undefined){if(animal===5||animal===6)buildings++;continue}
   if((BUILDING_TYPES.has(type)||(id<=-(2**40)&&modernBuilding(type)?.kind==='building'))&&!state.roadIds?.includes(id)&&state.roadTypes?.[id]===undefined)buildings++;
 }
 return {xp:state.xp||0,plots,land:area,trees,buildings};
}
export function achievementProgress(state,d,capacity=farmCapacity(state)){
 const metrics=FARM_METRICS.map(([key,label])=>({key,label,value:capacity[key],goal:d.requirements[key],met:capacity[key]>=d.requirements[key]}));
 return {metrics,met:metrics.filter(m=>m.met).length,ready:metrics.every(m=>m.met)};
}
export function claimAchievement(state,id,level){
 const d=ACHIEVEMENTS.find(x=>x.id===id);
 if(!d||d.lv>level||state.claimed.includes(id)||!achievementProgress(state,d).ready)return false;
 state.claimed.push(id);state.coins+=d.reward;state.xp+=d.xp;return true;
}
// Five fixed bundles; reuse existing bundle IDs and prices to keep completed
// deliveries from the current day paid only once. Locked bundles stay visible.
const PACKAGE_IDS=new Set(['basket-basic','basket-mixed','basket-breakfast','basket-orchard','basket-farm']);
export function dailyOrders(day,level,crops,unlock,farm,fruit){
 const item=(stock,i,n,d,name=d.name)=>({stock,i,n,name,price:d.price,model:d.model});
 const def=(id,name,lv,items,xp=15)=>({id,name,lv,items,xp,reward:Math.ceil(items.reduce((t,a)=>t+a.n*a.price,0)*1.25),model:items[0].model});
 const q=(i,base,range)=>base+((day+i)%range+range)%range;
 const crop=(i,n)=>item('stock',i,n,crops[i]),animal=(i,n)=>item('farmStock',i,n,farm[i],farm[i].product),tree=(i,n)=>item('fruitStock',i,n,{...fruit[i],model:'orchard-'+i});
 return [
  def('basket-basic','Giỏ nông sản đồng quê',1,[crop(0,q(0,2,3)),crop(3,2),crop(4,3)],20),
  def('basket-mixed','Rau củ vườn nhà',3,[crop(1,3),crop(2,3),crop(3,2)],25),
  def('basket-breakfast','Bữa sáng tươi ngon',4,[crop(4,5),animal(0,2),animal(1,1)],30),
  def('basket-orchard','Giỏ trái cây theo mùa',7,[tree(0,2),tree(1,2)],35),
  def('basket-farm','Nông sản tuyển chọn',8,[crop(6,3),animal(4,2),tree(0,2)],40)
 ];
}
export const doneOrders=(state,day)=>state.orders?.day===day&&Array.isArray(state.orders.done)?state.orders.done:[];
export function canDeliver(state,order){
 const required=new Map();
 for(const a of order.items){
   if(!Number.isSafeInteger(a.n)||a.n<1||!['stock','farmStock','fruitStock'].includes(a.stock))return false;
   const key=a.stock+':'+a.i,n=(required.get(key)||0)+a.n;required.set(key,n);
   if(!Number.isSafeInteger(state[a.stock]?.[a.i])||state[a.stock][a.i]<n)return false;
 }
 return order.items.length>0;
}
export function deliverOrder(state,order,day,level,now){
 if(farmDayAt(now)!==day||!PACKAGE_IDS.has(order.id)||order.lv>level||doneOrders(state,day).includes(order.id)||!canDeliver(state,order))return false;
 recordStat(state,'order',1,now);
 for(const a of order.items)state[a.stock][a.i]-=a.n;
 state.orders={...(state.orders||{}),day,done:[...doneOrders(state,day),order.id]};
 state.coins+=order.reward;state.xp+=order.xp;return true;
}
