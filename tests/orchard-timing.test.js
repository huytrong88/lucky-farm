import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../game-3d.html',import.meta.url),'utf8');
const catalogue=html.slice(html.indexOf('const orchard='),html.indexOf('game.orchardIds='));
const orchard=vm.runInNewContext(catalogue+'orchard');
const behavior=html.slice(html.indexOf('function updateTree('),html.indexOf('function placeDecor('));
const HOUR=3600000;

test('every fruit tree has a six-hour harvest cycle',()=>{
  assert.deepEqual(Array.from(orchard,d=>d.name),['Cam','Chanh vàng','Đào','Anh đào','Táo']);
  for(const d of orchard)assert.equal(d.h,6);
});
test('all fruit models ripen at 6h and harvest resets only the selected tree',()=>{
  for(let k=0;k<orchard.length;k++){
    const treeAt=100*HOUR;let now=treeAt+6*HOUR-1;
    const other={treeAt:treeAt-10*HOUR,x:14,z:3,mature:true,stored:false};
    const p={treeAt,x:4,z:8,angle:1,mature:true,stored:false};
    const game={positions:{'-1':p,'-2':other},fruitStock:[1,2,3,4,5],stats:{harvest:2},coins:5829};
    const beforeOther=structuredClone(other),beforeStock=[...game.fruitStock];const notices=[];let job,saves=0;
    const fruit={isMesh:true,material:{name:orchard[k].fruit},userData:{},visible:false};
    const appleStages=[0,1,2,3].map(appleStage=>({userData:{appleStage},visible:false}));
    const o={userData:{},traverse(fn){[fruit,...appleStages].forEach(fn)}};
    const ctx=vm.createContext({game,decor:{'-1':{...orchard[k],tree:k}},care:3,tillMode:false,HOUR,
      Date:{now:()=>now},notice:t=>notices.push(t),inspectStatus(){},periodQuest(){},placed:new Map([[-1,o]]),
      objectWork(i,kind,done,guard){job={i,kind,done,guard}},save(){saves++}});
    vm.runInContext(behavior,ctx);
    const update=()=>vm.runInContext('updateTree(-1,placed.get(-1))',ctx);
    const harvest=()=>vm.runInContext('harvestTree(-1)',ctx);
    update();assert.equal(o.userData.treeState,k===4?2:0);harvest();
    assert.equal(job,undefined);assert.equal(saves,0);assert.equal(p.treeAt,treeAt);
    now=treeAt+6*HOUR;update();assert.equal(o.userData.treeState,k===4?3:1);harvest();
    assert.equal(job.kind,'harvest');assert.equal(job.guard(),null);job.done();
    beforeStock[k]++;assert.deepEqual(game.fruitStock,beforeStock);assert.equal(saves,1);
    assert.equal(game.coins,5829);assert.deepEqual(other,beforeOther);assert.equal(p.x,4);assert.equal(p.z,8);assert.equal(p.angle,1);
    assert.equal(p.treeAt,now);assert.equal(game.stats.harvest,3);
    assert.match(job.guard(),/chưa chín/);
  }
});
