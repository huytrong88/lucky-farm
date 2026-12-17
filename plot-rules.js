// V6.0.67: stable plot IDs, original tier prices, arbitrary quantities.
export const PLOT_TIERS=Object.freeze([[3,300],[5,1200],[8,2000],[12,3000],[16,4500],[20,6000],[25,8000],[30,10000],[35,12000],[40,15000],[45,18000],[50,22000]].map(Object.freeze));
export const START_PLOTS=9, MAX_PLOTS=START_PLOTS+9*PLOT_TIERS.length;
export const plotQuota=level=>START_PLOTS+9*PLOT_TIERS.filter(([lv])=>lv<=level).length;
export const hasVariablePlots=s=>s?.plotSlotsV2===true||Array.isArray(s?.plots)&&s.plots.length%9!==0;
export const validPlotCount=s=>Array.isArray(s?.plots)&&s.plots.length>=START_PLOTS&&s.plots.length<=MAX_PLOTS&&(s.plots.length%9===0||s.plotSlotsV2===true);
export function plotQuote(owned,level,n){
  if(!Number.isSafeInteger(owned)||owned<START_PLOTS||!Number.isSafeInteger(n)||n<1||owned+n>plotQuota(level))return Infinity;
  let skip=owned-START_PLOTS,left=n,total=0;
  for(const [lv,price] of PLOT_TIERS){
    if(lv>level)break;
    const offset=Math.min(9,skip);skip-=offset;
    const take=Math.min(left,9-offset);
    // Each tier costs exactly its former package price, regardless of purchase split.
    total+=Math.ceil((offset+take)*price/9)-Math.ceil(offset*price/9);left-=take;
    if(!left)return total;
  }
  return Infinity;
}
export function affordablePlots(owned,level,coins){
  let n=0;while(n<plotQuota(level)-owned&&plotQuote(owned,level,n+1)<=coins)n++;return n;
}
export function planPlotPurchase(game,level,n){
  if(!validPlotCount(game)||!Number.isSafeInteger(game.coins)||game.coins<0||!game.layout)return {error:'Dữ liệu ô ruộng không hợp lệ'};
  const cost=plotQuote(game.plots.length,level,n);
  if(!Number.isFinite(cost))return {error:'Vượt giới hạn ô ruộng'};
  if(cost>game.coins)return {error:'Không đủ xu'};
  const plots=game.plots.slice(),layout={...game.layout},ids=[];
  for(let i=0;i<n;i++){
    const k=plots.length,key='plot-'+k;
    if(Object.hasOwn(layout,key))return {error:'Trùng mã ô ruộng; không ghi đè dữ liệu'};
    plots.push(null);layout[key]={x:0,z:0,angle:0,stored:true};ids.push(k);
  }
  const state={...game,plots,layout,coins:game.coins-cost,plotSlotsV2:true};
  if(JSON.stringify(state).length>340000)return {error:'Kho dữ liệu đã gần đầy'};
  return {state,ids,cost};
}
// Keep an isolated journal once variable plots are used. Previous clients
// can still write their legacy key, but cannot erase the new local snapshot.
export const plotStorageKey=k=>k+':plots-v2';
export function plotRead(k,get,valid){
  const newer=get(plotStorageKey(k));return valid(newer)?newer:get(k);
}
export function plotWrite(k,value,get,put,hasV2){
  return put(hasV2(value)||get(plotStorageKey(k))!==null?plotStorageKey(k):k,value);
}
