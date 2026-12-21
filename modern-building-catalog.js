// String catalogue keys live outside the legacy numeric array/road namespace.
export const MODERN_VILLA_TYPE='modern-villa-v1';
export const MODERN_BUILDINGS=Object.freeze({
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
});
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
 {name:'Nhà ở',x:-7,z:-15,zoom:.58},
 {name:'Trung tâm',x:19,y:4,z:-13,zoom:.58},
 {name:'Công viên',x:-15,z:15,zoom:.78},
 {name:'Giao thông',x:10,z:16,zoom:.49},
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
 for(const type of Object.keys(MODERN_BUILDINGS))put(type,0,0,0,true);
 return s;
}
