// String catalogue keys live outside the legacy numeric array/road namespace.
export const MODERN_VILLA_TYPE='modern-villa-v1';
export const ORIGINAL_CITY_CATALOG=Object.freeze({
 ["modern-villa-v1"]:Object.freeze({name:"Biệt thự hiện đại",model:"modern-villa-v1",cost:850,lv:5,w:6,x:0,z:0,kind:"building"}),
 ["city-single-house-v1"]:Object.freeze({name:"Nhà hiện đại một tầng",model:"city-single-house-v1",cost:450,lv:3,w:5.4,x:0,z:0,kind:"building"}),
 ["city-pool-villa-v1"]:Object.freeze({name:"Biệt thự hồ bơi",model:"city-pool-villa-v1",cost:1450,lv:8,w:8,x:0,z:0,kind:"building"}),
 ["city-cafe-v1"]:Object.freeze({name:"Quán cà phê sân vườn",model:"city-cafe-v1",cost:550,lv:4,w:5.8,x:0,z:0,kind:"building"}),
 ["city-market-v1"]:Object.freeze({name:"Cửa hàng nông sản",model:"city-market-v1",cost:650,lv:5,w:6,x:0,z:0,kind:"building"}),
 ["city-warehouse-v1"]:Object.freeze({name:"Kho hàng hiện đại",model:"city-warehouse-v1",cost:780,lv:6,w:7,x:0,z:0,kind:"building"}),
 ["city-highrise-v1"]:Object.freeze({name:"Chung cư cao tầng",model:"city-highrise-v1",cost:2400,lv:12,w:7.5,x:0,z:0,kind:"building"}),
 ["city-tower-v1"]:Object.freeze({name:"Tháp cao ốc",model:"city-tower-v1",cost:4800,lv:18,w:8.5,x:0,z:0,kind:"building"}),
 ["city-waterpark-v1"]:Object.freeze({name:"Công viên nước",model:"city-waterpark-v1",cost:3200,lv:14,w:12,x:0,z:0,kind:"building"}),
 ["city-airport-v1"]:Object.freeze({name:"Sân bay",model:"city-airport-v1",cost:6500,lv:22,w:15,x:0,z:0,kind:"building"}),
 ["city-station-v1"]:Object.freeze({name:"Nhà ga đường sắt",model:"city-station-v1",cost:2800,lv:13,w:11.5,x:0,z:0,kind:"building"}),
 ["city-road-straight-v1"]:Object.freeze({name:"Đường phố thẳng",model:"city-road-straight-v1",cost:35,lv:4,w:3,x:0,z:0,kind:"street"}),
 ["city-road-turn-v1"]:Object.freeze({name:"Đường phố góc cua",model:"city-road-turn-v1",cost:35,lv:4,w:3,x:0,z:0,kind:"street"}),
 ["city-road-t-v1"]:Object.freeze({name:"Ngã ba thành phố",model:"city-road-t-v1",cost:45,lv:4,w:3,x:0,z:0,kind:"street"}),
 ["city-road-cross-v1"]:Object.freeze({name:"Ngã tư thành phố",model:"city-road-cross-v1",cost:50,lv:4,w:3,x:0,z:0,kind:"street"}),
 ["city-road-end-v1"]:Object.freeze({name:"Đoạn đường cụt",model:"city-road-end-v1",cost:30,lv:4,w:3,x:0,z:0,kind:"street"}),
 ["city-street-lamp-v1"]:Object.freeze({name:"Cột đèn đường",model:"city-street-lamp-v1",cost:90,lv:4,w:0.8,x:0,z:0,kind:"streetFurniture"}),
 ["city-traffic-light-v1"]:Object.freeze({name:"Đèn giao thông",model:"city-traffic-light-v1",cost:110,lv:5,w:0.8,x:0,z:0,kind:"streetFurniture"}),
 ["city-car-v1"]:Object.freeze({name:"Ô tô con",model:"city-car-v1",cost:250,lv:5,w:1.75,x:0,z:0,kind:"vehicle"}),
 ["city-bus-v1"]:Object.freeze({name:"Xe buýt",model:"city-bus-v1",cost:500,lv:7,w:2.8,x:0,z:0,kind:"vehicle"}),
 ["city-swimming-pool-v1"]:Object.freeze({name:"Bể bơi",model:"city-swimming-pool-v1",cost:1100,lv:8,w:7.5,x:0,z:0,kind:"recreation"}),
 ["city-lake-v1"]:Object.freeze({name:"Hồ tự nhiên",model:"city-lake-v1",cost:2200,lv:12,w:16,x:0,z:0,kind:"nature"}),
 ["city-hill-v1"]:Object.freeze({name:"Đồi xanh",model:"city-hill-v1",cost:750,lv:6,w:12,x:0,z:0,kind:"nature"}),
 ["city-mountain-v1"]:Object.freeze({name:"Dãy núi",model:"city-mountain-v1",cost:2600,lv:14,w:15,x:0,z:0,kind:"nature"}),
 ["city-forest-v1"]:Object.freeze({name:"Rừng cây",model:"city-forest-v1",cost:1200,lv:9,w:13,x:0,z:0,kind:"nature"}),
 ["city-school-v1"]:Object.freeze({name:"Trường học",model:"city-school-v1",cost:2600,lv:13,w:12,x:0,z:0,kind:"building"}),
 ["city-hospital-v1"]:Object.freeze({name:"Bệnh viện",model:"city-hospital-v1",cost:4200,lv:17,w:13,x:0,z:0,kind:"building"}),
});
export const MOBILITY_NEW_CATALOG=Object.freeze(Object.fromEntries([
 ['city-football-v1','Sân bóng đá',950,7,9,'recreation'],
 ['city-stadium-v1','Sân vận động',3200,14,12,'recreation'],
 ['city-grass-v1','Thảm cỏ',20,3,3,'grass'],
 ['city-plane-v1','Máy bay',900,12,2.5,'aircraft'],
 ['city-runway-v1','Đường băng',60,10,3,'runway'],
 ['city-rail-straight-v1','Đường ray thẳng',45,8,3,'rail'],
 ['city-rail-turn-v1','Đường ray góc cua',50,8,3,'rail'],
 ['city-train-v1','Tàu điện',1200,12,2.05,'train'],
 ['city-person-man-v1','Người đàn ông',80,3,.50,'pedestrian'],
 ['city-person-woman-v1','Người phụ nữ',80,3,.47,'pedestrian'],
 ['city-person-child-v1','Trẻ em',70,3,.35,'pedestrian'],
 ['city-person-dress-v1','Phụ nữ mặc váy',90,3,.49,'pedestrian'],
 ['city-person-elder-v1','Người cao tuổi',90,3,.49,'pedestrian'],
].map(([model,name,cost,lv,w,kind])=>[model,Object.freeze({name,model,cost,lv,w,x:0,z:0,kind})])));
export const MOBILITY_PRICE_FACTOR=1.5;
export const MOBILITY_CATALOG=Object.freeze(Object.fromEntries(Object.entries({...ORIGINAL_CITY_CATALOG,...MOBILITY_NEW_CATALOG}).map(([type,d])=>[type,Object.freeze({...d,cost:Math.round(d.cost*MOBILITY_PRICE_FACTOR)})])));
export const URBAN_STOP_CATALOG=Object.freeze(Object.fromEntries([
 ['city-bus-stop-v1','Trạm xe buýt / đón khách',225,5,3,'transitStop'],
 ['city-rail-platform-v1','Sân ga tàu điện',900,10,10,'transitStop'],
 ['city-air-gate-v1','Cổng đón khách sân bay',675,12,4.2,'transitStop'],
].map(([model,name,cost,lv,w,kind])=>[model,Object.freeze({model,name,cost,lv,w,kind,x:0,z:0})])));
export const MODERN_BUILDINGS=Object.freeze({...ORIGINAL_CITY_CATALOG,...MOBILITY_NEW_CATALOG,...URBAN_STOP_CATALOG});
export const LANDSCAPE_CATALOG=ORIGINAL_CITY_CATALOG;
export const LANDSCAPE_TYPES=Object.freeze(["city-swimming-pool-v1", "city-lake-v1", "city-hill-v1", "city-mountain-v1", "city-forest-v1", "city-school-v1", "city-hospital-v1"]);
export const BASE_CITY_CATALOG=Object.freeze(Object.fromEntries(Object.entries(ORIGINAL_CITY_CATALOG).filter(([type])=>!LANDSCAPE_TYPES.includes(type))));
export const modernBuilding=type=>typeof type==='string'&&Object.hasOwn(MODERN_BUILDINGS,type)?MODERN_BUILDINGS[type]:null;
export const VILLA_DEMO_KEY='lucky-farm-modern-villa-demo-v1';
export const VILLA_DEMO_ROUTE='/villa-demo';
export const isVillaDemo=pathname=>pathname===VILLA_DEMO_ROUTE||pathname===VILLA_DEMO_ROUTE+'/';
export function villaDemoState(now=Date.now()){
 const id=-(2**40),stored=id-1;
 const plots=Array.from({length:9},(_,i)=>({type:i%5,at:now-3600000,last:now,duration:[300000,1500000,2700000,600000,120000][i%5],growth:[300000,1500000,2700000,600000,120000][i%5]*(i%3===0?1:.65),dryAt:now+3600000,pest:false,fed:false}));
 return {coins:12000,xp:6178,balanceV2:true,cropCatalogV3:true,plots,stock:[28,13,15,14,32,9,3,8,10,1],seeds:[25,14,7,10,21,12,4,8,12,3],decor:[3,4,5,6,id,stored],buildingIds:{[id]:MODERN_VILLA_TYPE,[stored]:MODERN_VILLA_TYPE},positions:{3:{x:9,z:-10},4:{x:-9,z:-10},5:{x:9,z:8},6:{x:9,z:0},[id]:{x:3,z:3,angle:0,stored:false},[stored]:{x:0,z:0,angle:0,stored:true}},land:{left:-18,right:18,top:-18,bottom:18,paid:0},supplies:[15,4,5],claimed:[],tilled:{},stats:{plant:40,harvest:32,sell:22,feed:12,product:8,decor:6}};
}

export const CITY_DEMO_KEY='lucky-farm-modern-city-demo-v1';
export const CITY_DEMO_ROUTE='/city-demo';
export const isCityDemo=pathname=>pathname===CITY_DEMO_ROUTE||pathname===CITY_DEMO_ROUTE+'/';
// Only city infrastructure may occupy the surface of city streets.
// It still collides with other vehicles, poles, buildings, plots, and legacy roads.
export const cityStreetOverlap=(a,b)=>a==='street'&&['vehicle','streetFurniture'].includes(b)||b==='street'&&['vehicle','streetFurniture'].includes(a);
export const CITY_DISTRICTS=Object.freeze([
 {name:'Nhà ở',x:-7,z:-15,zoom:.48},
 {name:'Trung tâm',x:19,y:9,z:-14,zoom:.40},
 {name:'Công viên',x:-19,z:17,zoom:.65},
 {name:'Giao thông',x:7,z:19,zoom:.40},
 {name:'Toàn cảnh',x:0,z:0,zoom:.33},
 {name:'Nông trại',x:-4,z:1,zoom:1.0},
]);
export function cityDemoState(now=Date.now()){
 const s=villaDemoState(now);
 // Only fictional demo data is expanded; existing villa and player records stay unchanged.
 s.coins=180000;s.xp=80000;s.land={left:-30,right:30,top:-30,bottom:30,paid:0};
 s.decor=[];s.positions={};s.buildingIds={};s.stats.decor=0;
 let id=-(2**40);
 const put=(type,x,z,angle=0,stored=false)=>{const k=id--;s.decor.push(k);s.buildingIds[k]=type;s.positions[k]={x,z,angle,stored};s.stats.decor++};
 for(const [type,x,z] of [
  ['city-single-house-v1',-15,-17],['modern-villa-v1',-6,-17],['city-pool-villa-v1',3,-17],
  ['city-cafe-v1',-16,-7],['city-market-v1',3,-7],['city-warehouse-v1',16,-17],
  ['city-highrise-v1',22,-3],['city-tower-v1',24,-20],['city-waterpark-v1',-20,18],
  ['city-station-v1',-3,20],['city-airport-v1',17,20]
 ])put(type,x,z);
 const road='city-road-straight-v1';
 for(let x=-25.5;x<=25.5;x+=3)if(x!==10.5)put(road,x,7.5,Math.PI/2);
 put('city-road-t-v1',10.5,7.5);for(let z=-10.5;z<=4.5;z+=3)put(road,10.5,z);
 put('city-road-end-v1',10.5,-13.5,Math.PI);
 put('city-car-v1',-1.5,7.89,Math.PI/2);put('city-car-v1',4.5,7.10,-Math.PI/2);
 put('city-bus-v1',18,7.10,-Math.PI/2);put('city-traffic-light-v1',9.30,6.30);put('city-traffic-light-v1',11.72,8.7,Math.PI);
 for(let x=-22.5;x<=22.5;x+=9)put('city-street-lamp-v1',x,8.72,Math.PI);
 // One copy of every SKU is available in fast inventory for a hands-on preview.
 for(const type of Object.keys(BASE_CITY_CATALOG))put(type,0,0,0,true);
 return s;
}

export const LANDSCAPE_DEMO_KEY='lucky-farm-modern-landscape-demo-v1';
export const LANDSCAPE_DEMO_ROUTE='/landscape-demo';
export const isLandscapeDemo=path=>path===LANDSCAPE_DEMO_ROUTE||path===LANDSCAPE_DEMO_ROUTE+'/';
export const LANDSCAPE_DISTRICTS=Object.freeze([
 ...CITY_DISTRICTS,
 {name:'Hồ tự nhiên',x:-36,z:-4,y:.4,zoom:.65},
 {name:'Đồi núi',x:-25,z:-30,y:4,zoom:.40},
 {name:'Rừng cây',x:-35,z:17,y:1,zoom:.72},
 {name:'Bể bơi',x:-12,z:32,y:0,zoom:1.1},
 {name:'Trường học',x:3,z:-33,y:2,zoom:.78},
 {name:'Bệnh viện',x:24,z:-34,y:2,zoom:.72},
 {name:'Tháp cao ốc',x:24,z:-20,y:15,zoom:.55},
]);
export function landscapeDemoState(now=Date.now()){
 const s=cityDemoState(now);
 // Separate guest fixture, no modifications to existing city-demo or live player data.
 s.coins=230000;s.land={left:-45,right:36,top:-42,bottom:36,paid:0};
 let id=Math.min(...s.decor)-1;
 const put=(type,x,z,stored=false)=>{const k=id--;s.decor.push(k);s.buildingIds[k]=type;s.positions[k]={x,z,angle:0,stored};s.stats.decor++};
 for(const [type,x,z] of [
 ['city-swimming-pool-v1',-12,31],['city-lake-v1',-36,-4],
 ['city-hill-v1',-34,-22],['city-mountain-v1',-16,-33],['city-forest-v1',-35,17],
 ['city-school-v1',3,-33],['city-hospital-v1',24,-34]
 ]){put(type,x,z);put(type,0,0,true)}
 return s;
}

export const MOBILITY_DEMO_KEY='lucky-farm-modern-mobility-demo-v1';
export const MOBILITY_DEMO_ROUTE='/mobility-demo';
export const isMobilityDemo=path=>path===MOBILITY_DEMO_ROUTE||path===MOBILITY_DEMO_ROUTE+'/';
export const MOBILITY_DISTRICTS=Object.freeze([
 ...LANDSCAPE_DISTRICTS,
 {name:'Sân bóng và sân vận động',x:-14,z:43,y:1,zoom:.65},
 {name:'Đường băng sân bay',x:43.5,z:-1,y:1,zoom:.63},
 {name:'Tuyến tàu điện',x:42,z:28,y:.5,zoom:.77},
 {name:'Thảm cỏ và người đi bộ',x:15,z:43,y:0,zoom:1.15},
 {name:'Đô thị chuyển động',x:4,z:7.5,y:.5,zoom:.78},
]);
export function mobilityDemoState(now=Date.now()){
 const s=landscapeDemoState(now);
 s.coins=350000;s.land={left:-45,right:60,top:-42,bottom:54,paid:0};
 let id=Math.min(...s.decor)-1;
 const put=(type,x,z,angle=0,stored=false)=>{const k=id--;s.decor.push(k);s.buildingIds[k]=type;s.positions[k]={x,z,angle,stored};s.stats.decor++;return k};
 put('city-football-v1',-26,43);put('city-stadium-v1',-6,43);
 for(let x=10.5;x<=19.5;x+=3)for(let z=40.5;z<=46.5;z+=3)put('city-grass-v1',x,z);
 for(let z=-19.5;z<=16.5;z+=3)put('city-runway-v1',43.5,z);
 put('city-plane-v1',43.5,-10.5);
 const rail='city-rail-straight-v1',turn='city-rail-turn-v1';
 // Closed loop: each connection matches both adjoining track tile ports.
 for(let x=34.5;x<=52.5;x+=3)for(let z=22.5;z<=34.5;z+=3){
  if(x===34.5&&z===22.5)put(turn,x,z,-Math.PI/2);
  else if(x===52.5&&z===22.5)put(turn,x,z,Math.PI);
  else if(x===52.5&&z===34.5)put(turn,x,z,Math.PI/2);
  else if(x===34.5&&z===34.5)put(turn,x,z,0);
  else if(z===22.5||z===34.5)put(rail,x,z,Math.PI/2);
  else if(x===34.5||x===52.5)put(rail,x,z);
 }
 put('city-train-v1',43.5,22.5,Math.PI/2);
 for(const [type,x,z] of [
 ['city-person-man-v1',12,41],['city-person-woman-v1',16,44],
 ['city-person-child-v1',19,42],['city-person-dress-v1',-18,41],
 ['city-person-elder-v1',10,11]
 ])put(type,x,z);
 for(const type of Object.keys(MOBILITY_NEW_CATALOG))put(type,0,0,0,true);
 return s;
}
