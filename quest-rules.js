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
// One reward per work category per period. No income, purchases, repetitive
// care or extra tier stacking; lock difficulty to the level at period start.
const MISSION_BANDS=[
 {lv:1,plant:5,harvest:5,order:1,product:1,fruit:1,bonus:0},
 {lv:5,plant:8,harvest:8,order:2,product:2,fruit:2,bonus:5},
 {lv:10,plant:12,harvest:12,order:3,product:3,fruit:3,bonus:10},
 {lv:20,plant:18,harvest:18,order:4,product:5,fruit:5,bonus:20},
 {lv:30,plant:24,harvest:24,order:5,product:8,fruit:8,bonus:30}
];
const MISSION_TYPES={
 plant:['Gieo trồng đúng vụ','🌱','ô đã gieo',15],
 harvest:['Thu hoạch mùa vụ','🧺','lần thu hoạch',25],
 order:['Giao hàng đúng hẹn','📦','đơn đã giao',20],
 product:['Sản phẩm chăn nuôi','🥚','sản phẩm',25],
 fruit:['Trái cây tươi','🍊','lần thu quả',25]
};
export function periodDefinitions(kind,level,p){
 const lv=p?.missionV2?.level??level,band=MISSION_BANDS.filter(d=>d.lv<=lv).at(-1)||MISSION_BANDS[0],weekly=kind==='week';
 const keys=['plant','harvest','order'];
 // Alternate orchard/livestock in daily missions; weekly covers both once unlocked.
 if(lv>=5){if(weekly){keys.splice(0,1,'fruit');keys.push('product')}else keys.push((p?.id??0)%2===0?'fruit':'product')}
 else if(lv>=2)keys.push('product');
 return keys.map(key=>{const [name,icon,unit,base]=MISSION_TYPES[key];return {id:'v2:'+key,key,name,icon,unit,goal:band[key]*(weekly?5:1),reward:(base+band.bonus)*(weekly?5:1),xp:weekly?40:10,lv:1}});
}
export const periodProgress=(state,p,d)=>Math.max(0,(state.stats[d.key]||0)-(p.base[d.key]||0));
export function periodClaimStatus(p,d){
 return p.claimed.includes(d.id)||p.claimed.some(id=>OLD_KEYS.get(id)===d.key)?'claimed':'open';
}
// Only current-plan tasks appear. Old paid categories remain blocked internally
// until the next normal reset; current-plan claims are still shown as completed.
export function visiblePeriodDefinitions(kind,level,p){
 return periodDefinitions(kind,level,p).filter(d=>p.claimed.includes(d.id)||periodClaimStatus(p,d)==='open');
}
export function claimPeriod(state,kind,id,level,now,expectedPeriod){
 const p=ensurePeriod(state,kind,now,level);
 if(p.id!==expectedPeriod)return false;
 const d=periodDefinitions(kind,level,p).find(x=>x.id===id);
 if(!d||periodClaimStatus(p,d)!=='open'||periodProgress(state,p,d)<d.goal)return false;
 p.claimed.push(id);state.coins+=d.reward;state.xp+=d.xp;return true;
}
const ach=(id,name,key,lv,goal,reward,icon,xp=20)=>({id,name,key,lv,goal,reward,icon,xp});
const LEGACY=[
 ach(0,'Những hạt giống đầu tiên','plant',1,5,25,'🌱'),
 ach(1,'Vụ mùa đầu tiên','harvest',1,5,40,'🧺'),
 ach(2,'Quầy hàng khởi nghiệp','sell',1,100,30,'🪙'),
 ach(3,'Người bạn của vật nuôi','feed',1,2,20,'🥣'),
 ach(4,'Sản vật đầu tay','product',1,3,45,'🥛'),
 ach(5,'Góc nông trại xinh','decor',1,1,20,'🌳')
];
const series=[
 ['plant','Người gieo hạt','🌱',[[3,25,80],[8,100,220],[15,500,600],[25,1500,1800],[40,5000,4500]]],
 ['harvest','Mùa vàng','🧺',[[3,25,100],[8,100,300],[15,500,900],[25,1500,2400],[40,5000,6000]]],
 ['sell','Thương nhân','🪙',[[3,1000,100],[8,10000,400],[15,50000,1200],[25,200000,4000],[50,1000000,12000]]],
 ['feed','Người chăn nuôi','🥣',[[4,10,90],[10,50,250],[20,200,800],[35,1000,3000]]],
 ['product','Trang trại chăn nuôi','🥚',[[4,10,100],[10,50,350],[20,250,1500],[35,1000,4500]]],
 ['decor','Nhà xây dựng','🏡',[[4,5,80],[10,20,250],[20,50,750],[35,100,2000]]],
 ['order','Nhà cung ứng','📦',[[2,5,75],[6,25,250],[12,100,800],[25,500,3500],[40,1500,9000]]],
 ['till','Chuyên gia làm đất','🪏',[[2,20,60],[8,100,180],[15,500,550],[30,2000,2200]]],
 ['water','Người chăm cây','💧',[[2,10,60],[8,50,180],[15,250,600],[30,1000,2200]]],
 ['fruit','Vua trái cây','🍊',[[5,5,100],[10,30,350],[20,150,1500],[35,500,4500]]],
 ['plots','Nông trại rộng lớn','🌾',[[3,18,100],[8,36,300],[16,54,700],[25,72,1500],[40,99,3000],[50,117,5000]]],
 ['land','Mở mang đất đai','🗺️',[[5,20,100],[10,45,250],[20,110,800],[35,245,2000],[50,425,4500]]],
 ['rain','Người đón mưa','🌧',[[2,5,60],[8,20,200],[20,100,600],[40,300,1800]]]
];
const TITLES={
 plant:['Mầm xanh vững vàng','Người ươm giống','Chuyên gia gieo trồng','Nhà canh tác quy mô','Bậc thầy canh tác'],
 harvest:['Mùa màng khởi sắc','Người gặt hái','Vựa nông sản','Chủ mùa vàng','Huyền thoại mùa vàng'],
 sell:['Quầy hàng nhộn nhịp','Thương nhân uy tín','Nhà kinh doanh nông sản','Thương hiệu nông trại','Đế chế thương mại'],
 feed:['Người chăm đàn','Chủ đàn khỏe mạnh','Quản lý đàn chuyên nghiệp','Bậc thầy chăm sóc vật nuôi'],
 product:['Chuồng trại năng suất','Nguồn thực phẩm ổn định','Nhà sản xuất chăn nuôi','Trang trại chăn nuôi kiểu mẫu'],
 decor:['Người kiến tạo','Nông trại khang trang','Nhà quy hoạch nông trại','Kiến trúc sư điền trang'],
 order:['Đối tác tin cậy','Nhà cung ứng địa phương','Chuyên gia giao vận','Trung tâm phân phối','Nhà cung ứng hàng đầu'],
 till:['Luống đất màu mỡ','Người cải tạo đất','Chuyên gia chuẩn bị mùa vụ','Bậc thầy cải tạo đất'],
 water:['Giữ ẩm mầm xanh','Người chăm vườn','Chuyên gia tưới tiêu','Bậc thầy chăm cây'],
 fruit:['Vườn quả khởi sắc','Vườn cây trĩu quả','Nhà sản xuất trái cây','Vua trái cây'],
 plots:['Khu vườn mở rộng','Cánh đồng màu mỡ','Vùng canh tác chuyên canh','Khu sản xuất quy mô','Điền trang lớn','Điền trang kiểu mẫu'],
 land:['Bước đầu khai hoang','Nông trại rộng mở','Vùng đất thịnh vượng','Điền trang bát ngát','Lãnh địa nông nghiệp'],
 rain:['Đón giọt mưa đầu mùa','Người giữ nguồn nước','Chuyên gia tận dụng nước mưa','Nông trại xanh bền vững']
};
const TRACKS={
 plant:['Gieo trồng','ô đã gieo'],harvest:['Thu hoạch','lần thu hoạch'],sell:['Kinh doanh','xu doanh thu'],
 feed:['Chăm sóc vật nuôi','lần cho ăn'],product:['Sản xuất chăn nuôi','sản phẩm'],decor:['Xây dựng nông trại','vật phẩm'],
 order:['Cung ứng nông sản','đơn hàng'],till:['Cải tạo đất','ô làm đất'],water:['Chăm sóc cây','lần tưới'],
 fruit:['Vườn cây ăn quả','lần thu quả'],plots:['Quy mô canh tác','ô ruộng sở hữu'],land:['Mở rộng diện tích','ô đất mở rộng'],rain:['Tận dụng nước mưa','lần hứng mưa']
};
export const ACHIEVEMENT_TRACKS=Object.freeze(series.map(([key,,icon])=>({key,name:TRACKS[key][0],unit:TRACKS[key][1],icon})));
export const ACHIEVEMENTS=Object.freeze([...LEGACY,...series.flatMap(([key,name,icon,tiers])=>tiers.map(([lv,goal,reward],i)=>ach(key+':'+(i+1),TITLES[key][i],key,lv,goal,reward,icon,20+lv*2))).sort((a,b)=>a.lv-b.lv)]);
export function achievementProgress(state,d){
 return d.key==='plots'?state.plots.length:d.key==='land'?(state.land?.paid||0):(state.stats[d.key]||0);
}
export function claimAchievement(state,id,level){
 const d=ACHIEVEMENTS.find(x=>x.id===id);
 if(!d||d.lv>level||state.claimed.includes(id)||achievementProgress(state,d)<d.goal)return false;
 state.claimed.push(id);state.coins+=d.reward;state.xp+=d.xp;return true;
}
// Orders use immutable identifiers and deterministic quantities during a day.
// Old numeric crop order IDs keep the same amounts, rewards and XP.
export function dailyOrders(day,level,crops,unlock,farm,fruit){
 const item=(stock,i,n,d,name=d.name)=>({stock,i,n,name,price:d.price,model:d.model});
 const def=(id,name,lv,items,xp=15,bonus=1.25)=>({id,name,lv,items,xp,reward:Math.ceil(items.reduce((t,a)=>t+a.n*a.price,0)*bonus),model:items[0].model});
 const q=(i,base,range)=>base+((day+i)%range+range)%range;
 const result=crops.map((d,i)=>def(i,'Giao '+d.name,unlock[i],[item('stock',i,q(i,3,3),d)]));
 for(let i=0;i<farm.length;i++){const d=farm[i];result.push(def('farm:'+i,'Giao '+d.product,d.lv,[item('farmStock',i,q(i,1,3),d,d.product)],20))}
 for(let i=0;i<fruit.length;i++){const d=fruit[i];result.push(def('fruit:'+i,'Giao '+d.name,d.lv,[item('fruitStock',i,q(i,1,3),{...d,model:'orchard-'+i})],25))}
 const crop=(i,n)=>item('stock',i,n,crops[i]),animal=(i,n)=>item('farmStock',i,n,farm[i],farm[i].product),tree=(i,n)=>item('fruitStock',i,n,{...fruit[i],model:'orchard-'+i});
 result.push(
  def('basket-basic','Giỏ rau củ',1,[crop(0,q(0,2,3)),crop(3,2),crop(4,3)],20),
  def('basket-mixed','Giỏ rau quả',3,[crop(1,3),crop(2,3),crop(3,2)],25),
  def('basket-breakfast','Bữa sáng nông trại',4,[crop(4,5),animal(0,2),animal(1,1)],30),
  def('basket-orchard','Giỏ trái cây',7,[tree(0,2),tree(1,2)],35),
  def('basket-farm','Quà nông trại',8,[crop(6,3),animal(4,2),tree(0,2)],40),
  def('basket-market','Đơn hàng chợ lớn',10,[crop(7,4),crop(8,3),animal(1,2)],50),
  def('basket-premium','Đơn hàng đặc sản',12,[tree(2,2),tree(3,2),tree(4,2),animal(2,2)],60),
  def('bulk-grain','Xe hàng ngũ cốc',15,[crop(0,q(1,10,6)),crop(4,15)],70),
  def('bulk-produce','Nhà hàng cao cấp',20,[crop(7,8),crop(8,8),tree(4,4)],90),
  def('bulk-coop','Đại lý chăn nuôi',30,[animal(0,10),animal(1,6),animal(2,4),animal(4,6)],120)
 );
 return result.filter(d=>d.lv<=level);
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
 if(farmDayAt(now)!==day||order.lv>level||doneOrders(state,day).includes(order.id)||!canDeliver(state,order))return false;
 recordStat(state,'order',1,now);
 for(const a of order.items)state[a.stock][a.i]-=a.n;
 state.orders={...(state.orders||{}),day,done:[...doneOrders(state,day),order.id]};
 state.coins+=order.reward;state.xp+=order.xp;return true;
}
