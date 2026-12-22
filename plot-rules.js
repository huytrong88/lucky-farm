// V6.0.92: fixed-price individual plots; no level or total gameplay cap.
import {SAVE_BUDGET} from './land-rules.js';
export const PLOT_PRICE=40, START_PLOTS=9;
export const plotQuota=()=>Infinity;
export const hasVariablePlots=s=>s?.plotSlotsV2===true||Array.isArray(s?.plots)&&s.plots.length%9!==0;
export const validPlotCount=s=>Array.isArray(s?.plots)&&s.plots.length>=START_PLOTS&&(s.plotSlotsV2===true||s.plots.length<=117&&s.plots.length%9===0);
export function plotQuote(owned,level,n){
 if(!Number.isSafeInteger(owned)||owned<START_PLOTS||!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(owned+n)||!Number.isSafeInteger(n*PLOT_PRICE))return Infinity;
 return n*PLOT_PRICE;
}
export function affordablePlots(owned,level,coins,game){
 if(!Number.isSafeInteger(owned)||owned<START_PLOTS||!Number.isSafeInteger(coins)||coins<0)return 0;
 const funds=Math.floor(coins/PLOT_PRICE);
 return game?Math.min(funds,Math.max(0,Math.floor((SAVE_BUDGET-JSON.stringify(game).length-100)/80))):funds;
}
export function planPlotPurchase(game,level,n){
 if(!validPlotCount(game)||!Number.isSafeInteger(game.coins)||game.coins<0||!game.layout)return {error:'Dữ liệu ô ruộng không hợp lệ'};
 const cost=plotQuote(game.plots.length,level,n);
 if(!Number.isFinite(cost))return {error:'Số lượng ô ruộng không hợp lệ'};
 if(cost>game.coins)return {error:'Không đủ xu'};
 // Avoid allocating a huge array before the size check.
 if(n>Math.floor(SAVE_BUDGET/45))return {error:'Kho dữ liệu đã gần đầy'};
 const plots=game.plots.slice(),layout={...game.layout},ids=[];
 for(let i=0;i<n;i++){
  const k=plots.length,key='plot-'+k;
  if(Object.hasOwn(layout,key))return {error:'Trùng mã ô ruộng; không ghi đè dữ liệu'};
  plots.push(null);layout[key]={x:0,z:0,angle:0,stored:true};ids.push(k);
 }
 const state={...game,plots,layout,coins:game.coins-cost,plotSlotsV2:true,worldSchemaV3:true};
 if(JSON.stringify(state).length>SAVE_BUDGET)return {error:'Kho dữ liệu đã gần đầy'};
 return {state,ids,cost};
}
// Keep an isolated journal once variable plots are used. Previous clients
// can still write their legacy key, but cannot erase the new local snapshot.
export const plotStorageKey=k=>k+':plots-v2';
export const worldStorageKey=k=>k+':world-v3';
export const worldSchemaRequired=s=>s?.worldSchemaV3===true||Array.isArray(s?.plots)&&s.plots.length>117||Object.values(s?.buildingIds||{}).some(v=>typeof v==='string'&&(v.startsWith('city-')||v.startsWith('modern-villa')));
export function plotRead(k,get,valid){
  const world=get(worldStorageKey(k));if(valid(world))return world;
  const newer=get(plotStorageKey(k));return valid(newer)?newer:get(k);
}
export function plotWrite(k,value,get,put,hasV2){
  return put(worldSchemaRequired(value?.state??value)||get(worldStorageKey(k))!==null?worldStorageKey(k):hasV2(value)||get(plotStorageKey(k))!==null?plotStorageKey(k):k,value);
}
