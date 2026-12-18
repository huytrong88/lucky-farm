import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {plotQuota,plotQuote,affordablePlots,PLOT_TIERS,planPlotPurchase} from '../plot-rules.js';
import {storedPlotIds} from '../farm-rules.js';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const landCode=html.slice(html.indexOf('const landTiers='),html.indexOf('let landDraft='));
const upgradeCode=html.slice(html.indexOf('function upgradeMenu(){'),html.indexOf("document.querySelector('#level').onclick=upgradeMenu;"));
const catalogCode=html.slice(html.indexOf('function catalog('),html.indexOf('const shopTabs='));
function element(tag='div'){
 return {tag,children:[],attrs:{},dataset:{},classList:{add(){},toggle(){}},style:{},hidden:false,disabled:false,value:'',
 append(...c){this.children.push(...c)},replaceChildren(...c){this.children=c},setAttribute(k,v){this.attrs[k]=v},
 querySelectorAll(tag){return this.children.flatMap(c=>typeof c==='object'?[...(c.tag===tag?[c]:[]),...c.querySelectorAll(tag)]:[])},
 getBoundingClientRect(){return {left:0,top:0,width:48,height:36}}};
}
function setup({lv=10,coins=100000,paid=18,plots=9}={}){
 const game={coins,plots:Array(plots).fill(null),layout:{},land:{paid,cells:['0,0','0,1']},stock:[42],xp:100,decor:[4],positions:{4:{x:1,z:1}}};
 const menu=element(),buys=[],lands=[],effects=[],headers=[];
 const ctx=vm.createContext({game,menu,level:()=>lv,landDraft:null,plotCount:1,landCount:1,plotQuota,plotQuote,affordablePlots,PLOT_TIERS,storedPlotIds,ownedCells:()=>new Set(game.land.cells),
 document:{createElement:element,createTextNode:t=>t,querySelector:()=>null},thumbnail:()=>'',menuHeader:t=>headers.push(t),menuBody:()=>{const e=element();e.className='menuBody';menu.append(e);return e},
 cancelPlotPlacement(){},closeStatus(){},editing:null,packPrice:(n,p)=>Math.floor(n*p*(n>5?.95:1)),purchaseFx:(r,n,name)=>effects.push({n,name}),buyPlots:n=>{buys.push(n);const plan=planPlotPurchase(game,lv,n);assert.ok(!plan.error);Object.assign(game,plan.state)},beginLand:n=>lands.push(n)});
 vm.runInContext(landCode+upgradeCode+catalogCode+'upgradeMenu()',ctx);
 const body=()=>menu.children.find(x=>x.className==='menuBody');
 const row=i=>{const item=body().children[i],info=item.children[1],controls=info.children.find(c=>c.className==='quantityControls');return {item,info,minus:controls.children[0],count:controls.children[1],plus:controls.children[2],action:controls.children[3],summary:info.children.find(c=>c.className==='quantityTotal')}};
 const enter=(r,v)=>{r.count.value=String(v);r.count.oninput();r.count.onblur()};
 return {game,ctx,menu,buys,lands,effects,headers,body,row,enter};
}
test('upgrade reuses shop item and quantity control layout, no extra tabs or mutation before purchase',()=>{
 const t=setup(),before=structuredClone(t.game),p=t.row(0),l=t.row(1);
 assert.equal(t.body().children.length,2);assert.ok(t.body().children.every(c=>c.className==='item'));
 assert.equal(t.menu.children.some(c=>c.className==='tabs'),false);assert.equal(t.menu.dataset.page,'Nâng cấp');assert.match(t.headers[0],/Nâng cấp · 100000 xu/);
 assert.equal(p.action.textContent,'Mua');assert.equal(l.action.textContent,'Mua');
 assert.equal(p.count.inputMode,'numeric');assert.equal(l.count.inputMode,'numeric');
 p.plus.onclick();assert.equal(p.count.value,'2');p.minus.onclick();assert.equal(p.count.value,'1');
 t.enter(p,11);assert.equal(p.count.value,'11');assert.match(p.summary.textContent,/Tổng: 567 xu/);assert.doesNotMatch(p.summary.textContent,/Giảm/);
 t.enter(l,10);assert.match(l.summary.textContent,/Tổng: 2\.185 xu · Giảm 5%/);
 t.enter(l,20);assert.match(l.summary.textContent,/Tổng: 4\.320 xu · Giảm 10%/);assert.equal(l.plus.disabled,true);
 assert.deepEqual(t.game,before);assert.equal(t.effects.length,0);
});
test('plot buying uses existing plan; expansion only starts map selection and does not charge or animate',()=>{
 const t=setup(),p=t.row(0),l=t.row(1),before=structuredClone(t.game);
 t.enter(l,20);l.action.onclick();assert.deepEqual(t.lands,[20]);assert.deepEqual(t.game,before);assert.deepEqual(t.effects,[]);
 t.enter(p,11);p.action.onclick();assert.deepEqual(t.buys,[11]);assert.equal(t.game.coins,99433);assert.equal(t.game.plots.length,20);
 assert.deepEqual(storedPlotIds(t.game.plots,t.game.layout),Array.from({length:11},(_,i)=>i+9));
 for(const k of ['land','xp','stock','decor','positions'])assert.deepEqual(t.game[k],before[k]);
 assert.deepEqual(t.effects,[{n:11,name:'Ô đất trồng'}]);
});
test('upgrade quantity capped by affordability, level and existing 20-cell expansion limit',()=>{
 const t=setup({coins:100,paid:0}),p=t.row(0),l=t.row(1);
 t.enter(p,'999999');assert.equal(p.count.value,'3');assert.equal(p.plus.disabled,true);assert.equal(p.action.disabled,false);
 assert.equal(l.count.value,'0');assert.equal(l.action.disabled,true);assert.equal(l.plus.disabled,true);l.action.onclick();assert.deepEqual(t.lands,[]);
 const locked=setup({lv:1,coins:100000,paid:0});
 for(const r of [locked.row(0),locked.row(1)]){assert.equal(r.count.value,'0');assert.equal(r.action.disabled,true);assert.match(r.summary.textContent,/Mở thêm tại Lv\./);r.action.onclick()}
 assert.deepEqual(locked.buys,[]);assert.deepEqual(locked.lands,[]);
 const limited=setup({lv:5,paid:18,plots:27});
 assert.equal(limited.row(0).action.disabled,true);limited.enter(limited.row(1),999);assert.equal(limited.row(1).count.value,'2');
});
test('ordinary shop purchase and inventory sale retain their pricing and action behavior',()=>{
 const t=setup();
 const bought=[],sale=[9];let saves=0;Object.assign(t.ctx,{bought,sale,periodQuest(){},save(){saves++},keepScroll:f=>f(),inventory(){}});
 t.game.stats={sell:0};
 vm.runInContext("catalog('Cửa hàng','seed',[],[{name:'Hạt giống',detail:'10 xu',purchase:{price:10,run:n=>bought.push(n)}}],()=>{})",t.ctx);
 const p=t.row(0);t.enter(p,6);assert.equal(p.summary.textContent,'Tổng: 57 xu · Giảm 5%');p.action.onclick();assert.deepEqual(bought,[6]);
 vm.runInContext("catalog('Kho đồ','crop',[],[{name:'Ngô',detail:'20 xu',sale:{price:20,arr:sale,i:0}}],()=>{})",t.ctx);
 const r=t.row(0);t.enter(r,4);assert.equal(r.action.textContent,'Bán');assert.equal(r.summary.textContent,'Nhận: 80 xu · Kho 9');r.action.onclick();assert.equal(sale[0],5);assert.equal(t.game.coins,100080);assert.equal(t.game.stats.sell,80);assert.equal(saves,1);
});
