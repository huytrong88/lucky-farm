// Pure gameplay rules for v6.0.59; no inventory changes here.
export function cropCareError(p,progress,tool,quantity,now){
  if(!p)return 'Chưa gieo hạt';
  if(tool===3)return p.pest?'Cần phun thuốc sâu':progress<1?'Cây chưa trưởng thành':null;
  if(![0,1,2].includes(tool))return 'Công cụ không phù hợp với cây trồng';
  if(tool===1&&!p.pest)return 'Cây không có sâu bệnh';
  if(tool!==1&&progress>=1)return 'Cây đã trưởng thành';
  if(tool===0&&now<p.dryAt)return 'Cây chưa thiếu nước';
  if(tool===2&&p.fed)return 'Cây đã được bón phân trong vụ này';
  if(!(quantity>0))return 'Hết vật tư';
  return null;
}
export function animalCareError(p,kind,tool,quantity,now,ready){
  if(!p||p.stored||kind<0||kind>4)return 'Vật nuôi không có trên nông trại';
  if(tool===3){
    if(kind===0&&p.male)return !isChickenAdult(p)?'Gà chưa trưởng thành':'Gà trống: thu hồi về kho để bán';
    return ready?null:'Chưa đến lúc thu hoạch';
  }
  if(tool===0){
    if(kind===3)return 'Vịt không cần cho uống nước';
    if(kind===4)return 'Tổ ong không cần cho uống nước';
    if(now<(p.water||0))return 'Vật nuôi chưa khát';
    return quantity>0?null:'Hết nước';
  }
  if(Number.isInteger(tool)&&tool>=10&&tool<=13){
    if(kind!==tool-10)return 'Không đúng loại thức ăn';
    if(now<(p.food||0))return 'Vật nuôi vẫn còn thức ăn';
    return quantity>0?null:'Hết thức ăn';
  }
  return 'Công cụ không phù hợp với vật nuôi';
}
export const gridCenter=x=>Math.floor(x/3)*3+1.5;
export function storedPlotIds(plots,layout){return plots.flatMap((_,i)=>layout['plot-'+i]?.stored?[i]:[])}
export function buyPlotPack(game,price){
  if(!Number.isSafeInteger(price)||price<0||game.coins<price||game.plots.length+9>117)return [];
  const ids=[];game.coins-=price;
  for(let n=0;n<9;n++){const k=game.plots.length;game.plots.push(null);game.layout['plot-'+k]={x:0,z:0,angle:0,stored:true};ids.push(k)}
  return ids;
}
export function estimateCropMs(p,duration,now){
  if(p.growth>=duration)return 0;
  const rate=(now>=p.dryAt?.5:1)*(p.fed?1.5:1)*(p.pest?.25:1);
  return Math.max(0,(duration-p.growth)/rate);
}

// V6.0.65: a single source of truth for active work and livestock timers.
// Existing saves keep elapsed milliseconds; no data migration is necessary.
export const HOUR_MS=3600000;
export const FARM_WORK_MS=1000;
export const CHICK_GROWTH_MS=2*HOUR_MS;
export const FARM_PRODUCT_HOURS=Object.freeze([2,2,12,2,2]); // hen, cow, sheep, duck, hive
export const isChickenAdult=p=>(p?.age||0)>=CHICK_GROWTH_MS;
export const chickenModel=p=>isChickenAdult(p)?(p.male?'farm-rooster':'farm-hen'):
  'farm-chick'+Math.min(2,Math.max(0,Math.floor((p?.age||0)*3/CHICK_GROWTH_MS)));
export const animalProductDurationMs=k=>FARM_PRODUCT_HOURS[k]*HOUR_MS;

export function advanceAnimalProgress(p,k,now){
  if(!p||p.stored||!Number.isInteger(k)||k<0||k>=FARM_PRODUCT_HOURS.length)return;
  const start=p.last||now;
  const end=k===4?now:Math.min(now,p.food||0,k===3?now:p.water||0);
  let dt=Math.max(0,end-start);
  p.last=now;
  if(k===0&&!isChickenAdult(p)){
    const age=p.age||0;
    const grown=Math.min(dt,CHICK_GROWTH_MS-age);
    p.age=age+grown;
    dt-=grown;
  }
  if(k===0&&p.male)return;
  // An already-ready old save may contain more than the new two-hour target.
  // Preserve that elapsed value until the existing harvest action consumes it.
  const before=p.progress||0;
  p.progress=Math.max(before,Math.min(animalProductDurationMs(k),before+dt));
}
export function animalProductionReady(p,k){
  if(!p||p.stored||!Number.isInteger(k)||k<0||k>=FARM_PRODUCT_HOURS.length)return false;
  if(k===0&&(!isChickenAdult(p)||p.male))return false;
  return (p.progress||0)>=animalProductDurationMs(k);
}
export function animalProgressInfo(p,k){
  const chick=k===0&&!isChickenAdult(p);
  const duration=chick?CHICK_GROWTH_MS:animalProductDurationMs(k);
  const elapsed=chick?(p.age||0):k===0&&p.male?duration:(p.progress||0);
  return {chick,fraction:Math.max(0,Math.min(1,elapsed/duration)),remaining:Math.max(0,duration-elapsed)};
}
