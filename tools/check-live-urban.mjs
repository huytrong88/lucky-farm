// Browser verification against original local game assets and isolated guest data.
import {chromium} from 'playwright';
import {urbanDemoState,URBAN_CATALOG} from '../urban-city-catalog.js';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('release-check');await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const entry='const mobility=urbanEnabled?createUrbanRuntime(THREE,{scene,cache,selectables,statusElement:urbanStatus}):mobilityDemoMode?createMobilityRuntime(THREE):null;';
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{"account":null,"plotSchema":2,"passwordLogin":true,"citySchema":3,"upgradeSchema":1,"piSandbox":false}')}
  const name=['/','/villa-demo','/city-demo','/landscape-demo','/mobility-demo','/urban-demo'].includes(path)?'/game-3d.html':path,real=resolve(root,'.'+name);
  if(!real.startsWith(root+'/')){res.writeHead(403);return res.end()}
  let data=await readFile(real);
  if(name==='/game-3d.html'){
   data=data.toString().replace('https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js','/node_modules/three/examples/jsm/loaders/GLTFLoader.js').replace('https://esm.sh/three@0.170.0','/node_modules/three/build/three.module.js').replace('<script src="https://sdk.minepi.com/pi-sdk.js" defer></script>','<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>');
   if(!data.includes(entry))throw Error('Missing runtime entry');
   data=data.replace(entry,entry+`window.__urban=()=>mobility.diagnostics();window.__urbanScreen=(x,z)=>{const p=new THREE.Vector3(x,0,z).project(camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]};window.__urbanAnchors=()=>JSON.stringify(game.positions);`);
  }
  res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream'});res.end(data)
 }catch(e){res.writeHead(404);res.end(String(e))}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1,locale:'vi-VN'});
 const errors=[],failed=[];let accountCalls=0;
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('request',r=>{if(r.url().includes('/api/account'))accountCalls++});
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed')&&/city-|modern-villa/.test(m.text()))failed.push(m.text())});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const state=urbanDemoState(Date.now()),key='lucky-farm-v6-alpha',demoKey='lucky-farm-urban-life-demo-v1';
 await page.addInitScript(({key,state,demoKey})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));if(!localStorage.getItem(demoKey))localStorage.setItem(demoKey,JSON.stringify({sentinel:true}))},{key,state,demoKey});
 await page.goto(url+'/game-3d.html');await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 await page.waitForFunction(()=>window.__urban&&window.__urban().vehicles.length===10,null,{timeout:60000});
 assert.equal(await page.locator('#cityDistrict').count(),0,'Normal farm, not demo');
 assert.ok(accountCalls>0,'Normal account bootstrap runs');
 const diag=await page.evaluate(()=>window.__urban());
 assert.equal(diag.vehicles.find(v=>v.type==='city-train-v1').coaches.length,3);
 assert.ok(diag.people.length>=55);
 await page.locator('#shop').click();
 await page.locator('#menu .tabs button').last().click();
 assert.equal(await page.locator('#menu .item').count(),43);
 const readSave=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k+':release-v3')||localStorage.getItem(k+':plots-v2')||localStorage.getItem(k)),key);
 const before=await readSave(),original=await page.evaluate(k=>localStorage.getItem(k),key);
 const item=page.locator('#menu .item').first(),price=Object.values(URBAN_CATALOG)[0].cost;
 await item.locator('.quantityControls button').last().click();
 await page.waitForFunction(({k,c,n})=>{const s=JSON.parse(localStorage.getItem(k+':release-v3')||'{}');return s.coins===c&&s.decor?.length===n},{k:key,c:before.coins-price,n:before.decor.length+1},{timeout:25000});
 const after=await readSave();assert.equal(after.releaseSchema3,true);assert.equal(after.plots.length,before.plots.length);for(let i=0;i<before.plots.length;i++){const p=before.plots[i],q=after.plots[i];if(!p){assert.equal(q,null);continue}assert.equal(q.type,p.type);assert.equal(q.at,p.at);assert.equal(q.duration,p.duration);assert.ok(q.growth>=p.growth,'Crop growth can advance naturally during the purchase')};assert.deepEqual(after.layout,before.layout);assert.deepEqual(after.stock,before.stock);
 for(const id of before.decor){assert.equal(after.buildingIds[id],before.buildingIds[id]);assert.deepEqual(after.positions[id],before.positions[id])}
 const legacy=JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key));assert.equal(legacy.coins,before.coins);assert.equal(legacy.decor.length,before.decor.length);assert.equal(legacy.releaseSchema3,undefined);
 assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).sentinel,demoKey),true);
 await page.reload();await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal((await readSave()).coins,after.coins);assert.equal((await readSave()).decor.length,after.decor.length);
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('Production path: 43 city items, simulation, purchase, legacy save isolation and reload verified');
}finally{await browser.close();server.close()}
