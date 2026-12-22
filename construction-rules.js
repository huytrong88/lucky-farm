import {modernBuilding} from './modern-building-catalog.js';
// Existing static building IDs, road IDs and animal/tree IDs are not migrated.
// A separate negative ID namespace keeps new buildings individually addressable
// without changing the length of the original array-based model catalogue.
const FIRST_BUILDING_ID=-(2**40);
export const MAX_CONSTRUCTION_ORDER=9999;
// The account API accepts 350,000 JSON characters. Reserve space for
// synchronization bookkeeping and growth of position/period data.
const MAX_PURCHASE_STATE=340000;
export const bulkPrice=(n,unit)=>Math.floor(n*unit*(n>5?.95:1));

export function constructionType(id,defs,baseCount){
  const d=defs[id];
  if(!d||d.road!==undefined||d.farm!==undefined||d.tree!==undefined)return null;
  return d.buildingType??(Number.isInteger(id)&&id>=0&&id<baseCount?id:null);
}

export function restoreBuildingDefinitions(state,defs,baseCount){
  for(const [key,type] of Object.entries(state.buildingIds||{})){
    const id=Number(key);
    if(!Number.isSafeInteger(id)||id>FIRST_BUILDING_ID||
      !((Number.isInteger(type)&&type>=0&&type<baseCount)||modernBuilding(type))||!defs[type]||defs[id])continue;
    defs[id]={...defs[type],buildingType:type};
  }
}

export function constructionCount(state,defs,baseCount,type){
  return new Set(state.decor.filter(id=>constructionType(id,defs,baseCount)===type)).size;
}

export function planConstructionPurchase(state,{def,type,baseCount,road=false},n){
  if(!Number.isSafeInteger(n)||n<1||n>MAX_CONSTRUCTION_ORDER)return {error:'Số lượng không hợp lệ'};
  if(!def||!Number.isSafeInteger(def.cost)||def.cost<=0||
    !((Number.isInteger(type)&&type>=0&&(road||type<baseCount))||(!road&&modernBuilding(type)&&def.model===modernBuilding(type).model)))return {error:'Công trình không hợp lệ'};
  const total=bulkPrice(n,def.cost);
  if(!Number.isSafeInteger(state.coins)||state.coins<total)return {error:'Không đủ xu'};

  const occupied=new Set([...state.decor,...Object.keys(state.positions).map(Number),
    ...Object.keys(state.buildingIds||{}).map(Number),...Object.keys(state.orchardIds||{}).map(Number),
    ...Object.keys(state.farmIds||{}).map(Number),...(state.roadIds||[]),
    ...Object.keys(state.roadTypes||{}).map(Number)]);
  const draft={...state,decor:[...state.decor],positions:{...state.positions},
    stats:{...state.stats,decor:(state.stats.decor||0)+n},coins:state.coins-total};
  if(road){
    draft.roadIds=[...(state.roadIds||[])];
    draft.roadTypes={...(state.roadTypes||{})};
  }else{
    draft.buildingIds={...(state.buildingIds||{})};
    if(modernBuilding(type))draft.releaseSchema3=true;
    draft.xp=state.xp+10*n;
  }
  let next=road?draft.roadIds.reduce((max,id)=>Math.max(max,id),baseCount-1)+1:FIRST_BUILDING_ID;
  const ids=[];
  for(let j=0;j<n;j++){
    while(occupied.has(next))next+=road?1:-1;
    if(!Number.isSafeInteger(next))return {error:'Không thể tạo thêm mã công trình'};
    const id=next;
    occupied.add(id);
    ids.push(id);
    draft.decor.push(id);
    draft.positions[id]={x:road?0:def.x,z:road?0:def.z,angle:0,stored:true};
    if(road){draft.roadIds.push(id);draft.roadTypes[id]=type}
    else draft.buildingIds[id]=type;
    next+=road?1:-1;
  }
  if(JSON.stringify(draft).length>MAX_PURCHASE_STATE)
    return {error:'Kho dữ liệu gần đầy. Hãy mua ít hơn để giữ an toàn tiến độ.'};
  return {state:draft,ids,total};
}
