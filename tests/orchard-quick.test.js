import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {storedPlotIds} from '../farm-rules.js';
import {URBAN_CATALOG} from '../urban-city-catalog.js';
import {constructionType} from '../construction-rules.js';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const orchard=part('const orchard=','game.orchardIds=');
const treeDef=part('function treeDef(k)','for(let k=0;k<5;k++)');
const treeHelpers=part('function orchardStored(k)','for(const [i,k] of Object.entries(game.orchardIds))');
const quick=part('let quickCollapsed=','const eventTypes=');
const buy=part('function packPrice(','const invTabs=');
function element(tag='div'){
 const e={tag,children:[],dataset:{},style:{},scrollTop:0,classList:{toggle(){}},attrs:{},
 append(...c){this.children.push(...c);for(const v of c)v.parent=this},replaceChildren(...c){this.children=c},
 setAttribute(k,v){this.attrs[k]=v},addEventListener(){},
 querySelector(s){if(s==='.quickscroll')return this.children.find(c=>c.className==='quickscroll')||null;const v=s.match(/^\[data-tree="(\d+)"\]$/);return v?this.children.find(c=>c.dataset.tree===v[1])||null:null},
 getBoundingClientRect(){return {top:this.parent?.className==='quickscroll'?this.parent.children.indexOf(this)*50-this.parent.scrollTop:0}}};return e
}
function setup(){
 const game={coins:10000,seeds:[7],supplies:[],bucket:1,feedStock:[],decor:[-1,-2,-3,-4,-5,10],orchardIds:{'-1':0,'-2':0,'-3':1,'-4':2,'-5':3},positions:{'-1':{stored:true,x:0,z:0},'-2':{stored:true},'-3':{stored:false,x:4,z:8,treeAt:42},'-4':{stored:true},'-5':{stored:false,x:2,z:3},10:{stored:true}},plots:Array(9).fill(null),layout:{},fruitStock:[2,3,4,5,6],xp:3500};
 const seeds=element(),tools=element(),grow=element(),decor={},notices=[],selected=[],catalogs=[];let saves=0,lv=12;
 const document={createElement:element,querySelector:s=>s==='#quickSeeds'?seeds:s==='#quickTools'?tools:s==='#quickSeeds .quickscroll'?seeds.querySelector('.quickscroll'):grow};
 const ctx=vm.createContext({villaDemoMode:false,cityDemoMode:false,cityShopEnabled:true,demoCatalog:URBAN_CATALOG,constructionType,roadBase:16,game,decor,document,crops:[{name:'Ngô',model:'corn'}],supplies:[],farmKinds:[],unlock:[1],chosen:0,editing:null,tillMode:false,care:null,plotPlacement:false,storedPlotIds,level:()=>lv,
 notice:s=>notices.push(s),cancelPlotPlacement(){},collectRain(){},beginPlotPlacement(){},roadDef:k=>({name:'Đường '+k,model:'road'}),roadStored:()=>[],thumbnail:(m,i)=>m||i,bindQuickDrag(){},
 editDecor:id=>{selected.push(id);ctx.editing=id;vm.runInContext('refreshQuick()',ctx)},save(){saves++;vm.runInContext('refreshQuick()',ctx)},keepScroll:fn=>fn(),catalog:(title,tab,tabs,rows)=>catalogs.push(rows),shopTabs:[]});
 vm.runInContext(orchard+treeDef+treeHelpers+'for(const [i,k] of Object.entries(game.orchardIds))decor[i]=treeDef(k);'+quick+buy,ctx);
 const slot=k=>seeds.querySelector('.quickscroll')?.querySelector('[data-tree="'+k+'"]');
 const count=k=>slot(k)?.children[2]?.textContent;
 const refresh=()=>vm.runInContext('refreshQuick()',ctx);
 return {game,decor,ctx,seeds,slot,count,refresh,notices,selected,catalogs,saves:()=>saves,setLevel:n=>lv=n};
}
test('existing stored fruit trees appear by species with exact count and same 3D icon; planted trees stay hidden',()=>{
 const t=setup(),before=structuredClone(t.game);
 assert.equal(t.count(0),'×2');assert.equal(t.count(2),'×1');assert.equal(t.slot(0).children[0].src,'orchard-0');assert.equal(t.slot(2).children[1].textContent,'Đào');
 for(const k of [1,3,4])assert.equal(t.slot(k),null);
 assert.deepEqual(t.game,before);assert.equal(t.saves(),0);
 t.slot(0).onclick();assert.deepEqual(t.selected,[-1]);assert.match(t.slot(0).className,/active/);
 t.slot(0).onclick();assert.equal(t.ctx.editing,null);assert.equal(t.slot(0).className,'slot');assert.deepEqual(t.game,before);
});
test('quantity updates after placement, putting tree back in storage, and sale without duplicate new inventory',()=>{
 const t=setup();t.game.positions[-1].stored=false;t.refresh();assert.equal(t.count(0),'×1');t.slot(0).onclick();assert.deepEqual(t.selected,[-2]);
 t.ctx.editing=null;t.game.positions[-2].stored=false;t.refresh();assert.equal(t.slot(0),null);
 t.game.positions[-3].stored=true;t.refresh();assert.equal(t.count(1),'×1');
 t.game.decor=t.game.decor.filter(i=>i!==-4);delete t.game.positions[-4];delete t.game.orchardIds[-4];t.refresh();assert.equal(t.slot(2),null);
 assert.equal(t.count(1),'×1');
});
test('successful shop purchase expands quick storage, reveals purchased species, preserves existing state and price',()=>{
 const t=setup(),before=structuredClone(t.game);
 vm.runInContext('quickCollapsed[1]=true;refreshQuick();store("tree")',t.ctx);assert.equal(t.seeds.querySelector('.quickscroll'),null);
 const row=t.catalogs[0][4];assert.equal(row.name,'Táo');assert.equal(row.purchase.run(2),undefined);
 assert.equal(t.count(4),'×2');assert.equal(t.game.coins,before.coins-1600);assert.equal(t.saves(),1);
 assert.equal(vm.runInContext('quickCollapsed[1]',t.ctx),false);assert.equal(t.seeds.querySelector('.quickscroll').scrollTop,100);
 assert.deepEqual(t.game.fruitStock,before.fruitStock);assert.deepEqual(t.game.plots,before.plots);
 for(const i of before.decor)assert.deepEqual(t.game.positions[i],before.positions[i]);
 const ids=t.game.decor.filter(i=>t.decor[i]?.tree===4);assert.equal(ids.length,2);assert.ok(ids.every(i=>t.game.positions[i].stored===true));
});
test('locked and unaffordable purchases do not change player data or open quick slot',()=>{
 const t=setup();t.setLevel(4);const before=structuredClone(t.game);
 vm.runInContext('quickCollapsed[1]=true;refreshQuick()',t.ctx);
 assert.match(vm.runInContext('buyOrchard(0,1)',t.ctx),/Cần cấp/);assert.deepEqual(t.game,before);
 t.setLevel(12);assert.match(vm.runInContext('buyOrchard(4,99)',t.ctx),/Không đủ xu/);
 assert.deepEqual(t.game,before);assert.equal(t.saves(),0);assert.equal(t.seeds.querySelector('.quickscroll'),null);
});
