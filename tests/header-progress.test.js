import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const wallet=html.slice(html.indexOf('function wallet(){'),html.indexOf('const cropStageCache='));
test('XP progress lives beside login and status, no duplicate bar in wallet row',()=>{
 assert.match(html,/<div id="accountRow"><button id="accountButton"[^>]*>.*?<\/button><span id="accountSync"[^>]*>.*?<\/span><div id="accountProgress" class="levelProgress"><\/div><\/div><div id="wallet"><\/div>/u);
 assert.equal((html.match(/id="accountProgress"/g)||[]).length,1);
 assert.match(html,/#accountRow\{display:flex;align-items:center;gap:6px;width:100%\}/);
 assert.match(html,/#accountRow \.levelProgress\{position:relative;flex:0 0 135px;width:135px;min-width:135px;margin-left:auto;height:26px/);
});
test('wallet refresh updates the same account XP progress, leaves currency action intact',()=>{
 const element=()=>({children:[],style:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children}});
 const progress=element(),balance=element(),game={xp:150,coins:5829,stock:[1,2,3],products:[2,3]};
 let gifts=0;const ctx=vm.createContext({game,document:{createElement:element,querySelector:s=>s==='#wallet'?balance:progress},level:()=>5,xpInfo:xp=>({xp,need:300}),openGift:()=>gifts++});
 vm.runInContext(wallet+'wallet()',ctx);
 assert.equal(balance.children.length,4);
 assert.equal(progress.children.length,2);assert.equal(progress.children[0].style.width,'50%');
 assert.equal(progress.children[1].textContent,'150/300 XP · Lv.6');
 assert.equal(progress.attrs['aria-valuenow'],'150');assert.equal(progress.attrs['aria-valuemax'],'300');
 balance.children[2].onclick();assert.equal(gifts,1);
 game.xp=210;vm.runInContext('wallet()',ctx);
 assert.equal(progress.children.length,2);assert.equal(progress.children[0].style.width,'70%');
 assert.equal(progress.children[1].textContent,'210/300 XP · Lv.6');
 assert.equal(progress.attrs['aria-valuenow'],'210');assert.equal(balance.children.length,4);
});
