import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {cityStreetOverlap} from '../modern-building-catalog.js';
import {mobilityOverlap} from '../mobility-rules.js';
import {urbanContextOverlap} from '../urban-life-rules.js';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
class V {
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 clone(){return new V(this.x,this.y,this.z)}
 sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}
 add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}
}
class Box {
 constructor(min=new V(),max=new V()){Object.assign(this,{min,max})}
 getCenter(v){return v.set((this.min.x+this.max.x)/2,(this.min.y+this.max.y)/2,(this.min.z+this.max.z)/2)}
 getSize(v){return v.set(this.max.x-this.min.x,this.max.y-this.min.y,this.max.z-this.min.z)}
 translate(v){this.min.add(v);this.max.add(v);return this}
}
class Node {
 constructor(doc){this.doc=doc;this.children=[];this.dataset={};this.style={};this.attributes={};this.classList={add(){},remove(){}}}
 setAttribute(k,v){this.attributes[k]=v}
 append(...nodes){this.children.push(...nodes);for(const n of nodes){if(n.id)this.doc.nodes.set('#'+n.id,n);n.parent=this}}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this)}if(this.id)this.doc.nodes.delete('#'+this.id);for(const n of this.children)n.remove()}
}
function fixture(){
 const events={},document={nodes:new Map(),querySelector(k){return this.nodes.get(k)||null},createElement(){return new Node(this)},addEventListener(){}};
 document.body=new Node(document);const button=document.createElement();document.nodes.set('#arrangeToggle',button);
 const game={land:{left:0,right:15,top:0,bottom:15},positions:{10:{x:1.5,z:1.5,angle:0,treeAt:123},11:{x:7.5,z:7.5,angle:0}},decor:[10,11],plots:[{type:1,at:123}],coins:5829,xp:6178,stock:[4,5],layout:{},gridEnabled:false};
 const obj=(id,x,z)=>({userData:{decorId:id,label:'Nhà kính'},position:new V(x,0,z),rotation:{y:0},visible:true,parent:{},updateMatrixWorld(){}});
 const home=obj(10,1.5,1.5),obstacle=obj(11,7.5,7.5),placed=new Map([[10,home],[11,obstacle]]),saves=[],notices=[];
 const material={color:{setHex(v){this.value=v}}};
 const THREE={Vector3:V,Mesh:class{constructor(){this.position=new V();this.scale=new V();this.rotation={};this.material=material}},PlaneGeometry:class{},MeshBasicMaterial:class{},DoubleSide:2};
 const ctx=vm.createContext({urbanDemoMode:false,mobilityDemoMode:false,urbanEnabled:true,mobilityEnabled:true,mobilityOverlap,urbanContextOverlap,cityStreetOverlap,game,home,obstacle,placed,layoutObjects:new Map(),beds:[],THREE,document,scene:{add(){}},menu:{hidden:false},arrangeMode:false,arrangeMove:null,storageFailed:false,sessionMismatch:false,journal:null,tractorJob:null,farmJob:null,friendVisitOpen:false,landDraft:null,dragObject:null,dragStart:null,dragOffset:null,editing:null,care:null,tillMode:false,roadBounds:o=>new Box(new V(o.position.x-1,0,o.position.z-1),new V(o.position.x+1,2,o.position.z+1)),ownedCells:()=>new Set(Array.from({length:25},(_,i)=>(i%5)+','+Math.floor(i/5))),snapObject:(o,x,z)=>game.gridEnabled?[Math.floor(x/3)*3+1.5,Math.floor(z/3)*3+1.5]:[x,z],moveLayout:(o,x,z)=>{o.position.x=x;o.position.z=z},persistLayout:(o,homes)=>{game.positions[o.userData.decorId].x=o.position.x;game.positions[o.userData.decorId].z=o.position.z;saves.push({homes,state:structuredClone(game)})},closeObjectPopup(){},closeStatus(){},refreshQuick(){},cancelPlotPlacement(){},updatePreview(){},notice:s=>notices.push(s),commitRoad:(id,x,z)=>{const p=game.positions[id];p.x=Math.floor(x/3)*3+1.5;p.z=Math.floor(z/3)*3+1.5;saves.push(structuredClone(game));return true}});
 vm.runInContext(section('function placementConflict','function commitPlacement')+'\n'+section('const arrangeButton=','function itemCanRotate(o)'),ctx);
 const run=s=>vm.runInContext(s,ctx),ghost=()=>run('arrangeGhost');
 return {ctx,run,game,home,obstacle,saves,notices,document,button,ghost};
}
test('arrange toggle is beside grid controls, opens mode without writing and exits cleanly',()=>{
 assert.match(html,/<div class="navrow layoutNav"><button id="arrangeToggle"[^>]*>✥<\/button><button id="gridToggle"[^>]*>▦<\/button><button id="reset"[^>]*>⌂<\/button><\/div>/);
 const f=fixture(),before=structuredClone(f.game);
 f.run('toggleArrangeMode();beginArrangeMove(home)');assert.equal(f.button.attributes['aria-pressed'],'true');assert.equal(f.button.title,'Sắp xếp: Bật');
 f.run('previewArrangeMove(4.5,4.5)');assert.equal(f.ghost().visible,true);assert.equal(f.ghost().material.color.value,0x28b953);
 assert.deepEqual(f.game,before);assert.equal(f.home.position.x,1.5);assert.equal(f.saves.length,0);
 f.run('toggleArrangeMode()');assert.equal(f.button.attributes['aria-pressed'],'false');assert.equal(f.button.title,'Sắp xếp: Tắt');assert.equal(f.ghost().visible,false);assert.equal(f.document.querySelector('#arrangeMoveBar'),null);assert.deepEqual(f.game,before);
});
test('invalid location is red and confirmation cannot save; valid preview confirms exactly once without changing inventory or timers',()=>{
 const f=fixture(),before=structuredClone(f.game);f.run('toggleArrangeMode();beginArrangeMove(home);previewArrangeMove(7.5,7.5)');
 assert.equal(f.ghost().material.color.value,0xe34d43);assert.equal(f.document.querySelector('#arrangeConfirm').disabled,true);
 f.run('confirmArrangeMove();previewArrangeMove(-1,4)');assert.equal(f.document.querySelector('#arrangeConfirm').disabled,true);
 f.run('confirmArrangeMove()');assert.deepEqual(f.game,before);assert.equal(f.saves.length,0);
 f.run('previewArrangeMove(4.5,4.5)');assert.equal(f.document.querySelector('#arrangeConfirm').disabled,false);assert.equal(f.saves.length,0);
 f.run('confirmArrangeMove();confirmArrangeMove()');assert.equal(f.saves.length,1);assert.deepEqual(f.game,{...before,positions:{...before.positions,10:{...before.positions[10],x:4.5,z:4.5}}});assert.equal(f.ghost().visible,false);
});
test('confirmation revalidates newly occupied position, storage conflicts and an active farmer task',()=>{
 const f=fixture(),before=structuredClone(f.game);
 f.run('toggleArrangeMode();beginArrangeMove(home);previewArrangeMove(4.5,4.5)');f.obstacle.position.set(4.5,0,4.5);
 f.run('confirmArrangeMove()');assert.equal(f.saves.length,0);assert.equal(f.document.querySelector('#arrangeConfirm').disabled,true);
 f.obstacle.position.set(7.5,0,7.5);f.run('previewArrangeMove(4.5,4.5);storageFailed=true;confirmArrangeMove()');assert.equal(f.saves.length,0);assert.equal(f.ghost().visible,false);
 f.run('storageFailed=false;farmJob={object:10};confirmArrangeMove()');assert.equal(f.saves.length,0);assert.deepEqual(f.game,before);
});
test('grid placement snaps; roads always snap even with grid off; housed animals retain their home',()=>{
 const f=fixture();f.game.gridEnabled=true;f.run('toggleArrangeMode();beginArrangeMove(home);previewArrangeMove(4,4);confirmArrangeMove()');assert.equal(f.game.positions[10].x,4.5);
 f.game.gridEnabled=false;f.home.userData.roadFootprint=true;f.run('beginArrangeMove(home);previewArrangeMove(10,4);confirmArrangeMove()');assert.equal(f.game.positions[10].x,10.5);
 const g=fixture();g.game.positions[10].home=11;g.run('toggleArrangeMode();beginArrangeMove(home)');assert.equal(g.run('arrangeMove'),null);assert.match(g.notices.at(-1),/chuồng hoặc hồ/);
});
function gestures(){
 const handlers={},called=[],canvas={setPointerCapture(){},addEventListener(n,fn){handlers[n]=fn}};
 const ctx=vm.createContext({urbanDemoMode:false,mobilityDemoMode:false,urbanEnabled:true,mobilityEnabled:true,mobilityOverlap,urbanContextOverlap,renderer:{domElement:canvas},THREE:{Raycaster:class{},Vector2:class{},MathUtils:{clamp:(n,a,b)=>Math.max(a,Math.min(b,n))}},landDraft:null,editing:null,care:null,game:{land:{left:-15,right:15,top:-15,bottom:15}},navigationBounds:()=>({left:-15,right:15,top:-15,bottom:15}),minFarmZoom:()=>.65,zoom:1,target:{x:0,z:0},update(){called.push('pan')},closeStatus(){},pickAt:()=>({id:1}),layoutMenu:()=>called.push('select'),groundAt:e=>({x:e.clientX,z:e.clientY}),previewArrangeMove:()=>called.push('preview'),clearTimeout(){},setTimeout(){called.push('hold');return 1},notice(){},updatePreview(){}});
 vm.runInContext(section('const canvas=renderer.domElement','const directions=')+'\narrangeMode=true;',ctx);
 const send=(n,x,y,id=1)=>handlers[n]({clientX:x,clientY:y,pointerId:id});
 return {send,called,ctx,run:s=>vm.runInContext(s,ctx)};
}
test('tap tolerance accepts iPhone finger jitter but suppresses selection on pan and pinch',()=>{
 const g=gestures();g.send('pointerdown',10,10);g.send('pointermove',15,13);g.send('pointerup',15,13);assert.deepEqual(g.called,['select']);
 g.called.length=0;g.send('pointerdown',10,10);g.send('pointermove',30,10);g.send('pointerup',30,10);assert.deepEqual(g.called,['pan']);
 g.called.length=0;g.send('pointerdown',10,10,1);g.send('pointerdown',20,20,2);g.send('pointerup',20,20,2);g.send('pointerup',10,10,1);assert.deepEqual(g.called,[]);
 g.send('pointerdown',10,10);g.send('pointercancel',10,10);g.send('pointerup',10,10);assert.deepEqual(g.called,[]);
 g.run('arrangeMove={o:{}}');g.send('pointerdown',20,20);g.send('pointerup',20,20);assert.deepEqual(g.called,['preview']);
});
test('ordinary mode still supports long press and does not route taps into arrange mode',()=>{
 const g=gestures();g.run('arrangeMode=false');g.send('pointerdown',10,10);assert.deepEqual(g.called,['hold']);g.send('pointercancel',10,10);assert.deepEqual(g.called,['hold']);
});
test('real persistence updates attached homes before one save, while preserving existing animal and crop data',()=>{
 const game={positions:{2:{x:0,z:0,stored:false,angle:0,treeAt:345},3:{x:1,z:1,home:2,age:987,food:1234}},decor:[2,3],layout:{},plots:[{type:4,at:1234}],coins:10,xp:123};
 const o={userData:{decorId:2},position:{x:6,z:9},rotation:{y:0},visible:true};const saved=[];
 const ctx=vm.createContext({cityStreetOverlap,game,o,farmHomePosition:i=>{game.positions[i].x=game.positions[2].x+1;game.positions[i].z=game.positions[2].z+1},save:()=>saved.push(structuredClone(game))});
 vm.runInContext(section('function persistLayout(o,','let objectPopup=')+'persistLayout(o,true)',ctx);
 assert.equal(saved.length,1);assert.deepEqual(saved[0].positions[3],{x:7,z:10,home:2,age:987,food:1234});assert.equal(saved[0].positions[2].treeAt,345);assert.deepEqual(saved[0].plots,[{type:4,at:1234}]);
});

test('compact layout controls keep equal round buttons, and both action and confirmation panels use the same translucent theme',()=>{
 assert.match(html,/#navpad \.layoutNav\{display:grid;grid-template-columns:repeat\(3,34px\);gap:3px/);
 assert.match(html,/#navpad \.layoutNav button\{width:34px;height:34px;border-radius:50%/);
 const style=section('#arrangeMoveBar,.arrangePopup,.layoutPopup{','#arrangeMoveBar,.arrangePopup{bottom');
 assert.match(style,/width:max-content;max-width:min\(310px,calc\(100vw - 20px\)\)/);
 assert.match(style,/background:rgba\(255,253,240,\.72\)/);assert.match(style,/-webkit-backdrop-filter:blur\(9px\)/);
 assert.match(html,/p.className=arrangeMode\?'arrangePopup':'layoutPopup'/);
 assert.match(html,/min-height:44px;flex:1 1 auto;padding:5px 8px;font-size:12px/);
 assert.match(html,/#arrangeMoveBar \.arrangeButtons\{display:grid;grid-template-columns:1fr 1fr\}/);
});
test('actual object menu renders compact named action row and retains each action callback',()=>{
 const document={nodes:new Map(),createElement(){return new Node(this)},addEventListener(){}};document.body=new Node(document);
 const o={visible:true,parent:{},userData:{decorId:8,label:'Nhà kính'}},actions=[];
 const ctx=vm.createContext({o,document,arrangeMode:true,arrangeEditError:()=>'',closeStatus(){},closeObjectPopup(){},tractorJob:null,objectPopup:null,objectOutline:null,navigator:{},THREE:{BoxHelper:class{}},scene:{add(){}},arrangeLabel:o=>o.userData.label,isTractorObject:()=>false,itemCanRotate:()=>true,beginArrangeMove:()=>actions.push('move'),rotateLayoutItem:()=>actions.push('rotate'),game:{decor:[8],positions:{8:{stored:false}}},decor:{8:{}},removeDecor:()=>actions.push('store'),save:()=>actions.push('save'),notice(){}});
 vm.runInContext(section('function layoutMenu(o){',"document.addEventListener('pointerdown',e=>{if(objectPopup")+'layoutMenu(o)',ctx);
 const panel=document.body.children[0],buttons=panel.children[1];assert.equal(panel.className,'arrangePopup');assert.equal(panel.children[0].textContent,'Nhà kính');assert.equal(buttons.className,'arrangeButtons');
 assert.deepEqual(buttons.children.map(b=>b.textContent),['↔ Di chuyển','↻ Xoay 90°','↓ Cất kho']);
 for(const b of buttons.children)b.onclick();assert.deepEqual(actions,['move','rotate','store','save']);assert.equal(ctx.game.positions[8].stored,true);
});
