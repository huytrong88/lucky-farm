// Fixed-price land expansion. No level gates or cumulative cell allowance.
// Serialized save budget is a technical persistence guard, not a gameplay quota.
export const LAND_CELL_PRICE=50, SAVE_BUDGET=340000;
export const landCost=n=>Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(n*LAND_CELL_PRICE)?n*LAND_CELL_PRICE:Infinity;
export const validCell=k=>typeof k==='string'&&/^-?\d+,-?\d+$/.test(k)&&k.split(',').every(s=>Number.isSafeInteger(Number(s))&&Math.abs(Number(s))<Number.MAX_SAFE_INTEGER/3&&String(Number(s))===s);
export function landNeighbors(k){const [x,z]=k.split(',').map(Number);return [[x-1,z],[x+1,z],[x,z-1],[x,z+1]].map(a=>a.join(','))}
export function landBounds(cells){let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(const k of cells){const [x,z]=k.split(',').map(Number);left=Math.min(left,x*3);right=Math.max(right,(x+1)*3);top=Math.min(top,z*3);bottom=Math.max(bottom,(z+1)*3)}return {left,right,top,bottom}}
export function affordableLand(game){const coins=game?.coins;if(!Number.isSafeInteger(coins)||coins<0)return 0;return Math.min(Math.floor(coins/LAND_CELL_PRICE),Math.max(0,Math.floor((SAVE_BUDGET-JSON.stringify(game).length-100)/32)))}
export function planLandPurchase(game,owned,selected){
 const before=new Set(owned),add=new Set(selected),n=add.size,cost=landCost(n);
 if(!game?.land||!Number.isSafeInteger(game.coins)||game.coins<0||!before.size||[...before,...add].some(k=>!validCell(k))||[...add].some(k=>before.has(k))||!Number.isFinite(cost))return {error:'Dữ liệu đất không hợp lệ'};
 if(cost>game.coins)return {error:'Không đủ xu'};
 // Only cells connected to previously owned land can be purchased.
 const reached=new Set(before),q=[...before];
 for(let i=0;i<q.length;i++)for(const k of landNeighbors(q[i]))if(add.has(k)&&!reached.has(k)){reached.add(k);q.push(k)}
 if(reached.size!==before.size+n)return {error:'Ô mở rộng phải liền kề đất đã sở hữu'};
 const paid=Number.isSafeInteger(game.land.paid)&&game.land.paid>=0?game.land.paid:0;
 if(!Number.isSafeInteger(paid+n))return {error:'Dữ liệu đất không hợp lệ'};
 const state={...game,releaseSchema3:true,coins:game.coins-cost,land:{...game.land,...landBounds(reached),paid:paid+n,cells:[...reached]}};
 if(JSON.stringify(state).length>SAVE_BUDGET)return {error:'Kho dữ liệu đã gần đầy'};
 return {state,cost,count:n};
}
