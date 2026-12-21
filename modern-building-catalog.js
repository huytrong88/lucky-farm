// String catalogue keys live outside the legacy numeric array/road namespace.
export const MODERN_VILLA_TYPE='modern-villa-v1';
export const MODERN_BUILDINGS=Object.freeze({
 [MODERN_VILLA_TYPE]:Object.freeze({name:'Biệt thự hiện đại',model:MODERN_VILLA_TYPE,cost:850,lv:5,w:6,x:0,z:0})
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
