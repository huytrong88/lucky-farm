// Production route smoke test against an isolated mock cloud account; no production data.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {urbanDemoState,URBAN_CATALOG} from '../urban-city-catalog.js';
const root=process.cwd(),account={id:'a'.repeat(64),provider:'password',name:'release-test'};
// The demo factory predates the orchard/farm migrations. Represent a current
// production save, not a legacy farm that legitimately receives migration refunds.
const original=urbanDemoState(Date.now());Object.assign(original,{orchardV1:true,farmV1:true,retiredFarmDecorV1:true});original.seeds[9]=0;original.stock[9]=0;let cloud={accountId:account.id,state:structuredClone(original),rev:7,giftNet:0},writes=0;
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const entry='const mobility=urbanRuntimeEnabled?createUrbanRuntime(THREE,{scene,cache,selectables,statusElement:urbanStatus}):mobilityDemoMode?createMobilityRuntime(THREE):null;';
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost'),path=u.pathname;
  if(path==='/api/account'){
   const send=(body,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))};
   assert.equal(req.headers['x-lucky-world-schema'],'3');assert.equal(req.headers['x-lucky-plot-schema'],'2');
   switch(u.searchParams.get('action')){
    case 'config':return send({account,plotSchema:2,worldSchema:3,upgradeSchema:1,passwordLogin:true,piSandbox:false});
    case 'language':return send({accountId:account.id,language:'vi'});
    case 'state':
     if(req.method==='GET')return send(cloud);
     const chunks=[];for await(const c of req)chunks.push(c);
     const input=JSON.parse(Buffer.concat(chunks));assert.equal(input.accountId,account.id);assert.equal(input.rev,cloud.rev);
     cloud={...cloud,state:input.state,rev:cloud.rev+1,writeId:input.writeId};writes++;
     return send({rev:cloud.rev,writeId:input.writeId});
   }
   return send({error:'unknown'},400);
  }
  const name=path==='/'?'/game-3d.html':path,real=resolve(root,'.'+name);
  if(!real.startsWith(root+'/')){res.writeHead(403);return res.end()}
  let data=await readFile(real);
  if(name==='/game-3d.html'){
   data=data.toString().replace('https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js','/node_modules/three/examples/jsm/loaders/GLTFLoader.js').replace('https://esm.sh/three@0.170.0','/node_modules/three/build/three.module.js').replace('<script src="https://sdk.minepi.com/pi-sdk.js" defer></script>','<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>');
   assert.ok(data.includes(entry));data=data.replace(entry,entry+'window.__urban=()=>mobility.diagnostics();window.__save=()=>structuredClone(game);window.__focus=(x,z,w)=>{target.set(x,0,z);zoom=w;update()};');
  }
  res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream'});res.end(data);
 }catch(e){console.error(req.url,e.message);res.writeHead(404);res.end(String(e))}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1,locale:'vi-VN'});
 const errors=[],failed=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed'))failed.push(m.text())});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.addInitScript(({account})=>{localStorage.setItem('lucky-farm-v6-alpha',JSON.stringify({coins:456,sentinel:'guest'}));localStorage.setItem('lucky-farm-v6-last-account',JSON.stringify(account));}, {account});
 await page.goto(url+'/game-3d.html');await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal(await page.locator('#top').getAttribute('data-version'),'6.0.93');
 assert.equal(await page.locator('#cityDistrict').count(),0);
 await page.waitForFunction(()=>window.__urban?.().vehicles.length===10&&window.__urban().time>=1,null,{timeout:90000});
 const first=await page.evaluate(()=>window.__urban());
 assert.equal(first.vehicles.find(v=>v.type==='city-train-v1').coaches.length,3);
 assert.ok(first.people.length>=55);
 assert.equal((await page.evaluate(()=>window.__save())).coins,original.coins);
 await page.evaluate(()=>window.__focus(4,4,.16));
 await page.waitForFunction(()=>window.__urban().vehicles.some(v=>v.flight?.phase==='airborne'&&v.flight.altitude>15),null,{timeout:210000});
 assert.ok((await page.evaluate(()=>window.__urban())).vehicles.find(v=>v.type==='city-plane-v1').passengers.some(p=>p.mode==='seated'));
 await page.locator('#shop').click();
 await page.locator('#menu .tabs button').filter({hasText:/Đô thị|City/}).click();
 assert.equal(await page.locator('#menu .item').count(),Object.keys(URBAN_CATALOG).length);
 const row=page.locator('#menu .item').filter({hasText:/Người đàn ông|\bMan\b/}).first();
 await row.locator('.quantityControls button').last().click();
 const price=URBAN_CATALOG['city-person-man-v1'].cost;
 await page.waitForFunction(c=>window.__save().coins===c,original.coins-price,{timeout:20000});
 await page.locator('#menu .menuHead button').click();
 await page.locator('#level').click();const plots=page.locator('#menu .item').nth(0);
 assert.match(await plots.innerText(),/40\s*(xu|coins)/i);
 await plots.locator('input').fill('2');await plots.locator('input').blur();await plots.locator('.quantityControls button').last().click();
 await page.waitForFunction(()=>window.__save().plots.length===11,null,{timeout:20000});
 await page.locator('#menu .menuHead button').click();
 const deadline=Date.now()+45000;
 while(cloud.state.plots.length!==11&&Date.now()<deadline)await new Promise(r=>setTimeout(r,500));
 assert.equal(cloud.state.plots.length,11);
 assert.equal(cloud.state.coins,original.coins-price-80);
 assert.equal(cloud.state.worldSchemaV3,true);
 assert.deepEqual(cloud.state.stock,original.stock);
 assert.deepEqual(cloud.state.positions[original.decor[0]],original.positions[original.decor[0]]);
 assert.ok(writes>0);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-v6-alpha')).sentinel),'guest');
 await page.reload();await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal((await page.evaluate(()=>window.__save())).plots.length,11);
 assert.equal((await page.evaluate(()=>window.__save())).coins,original.coins-price-80);
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('PRODUCTION ROUTE OK: signed-in farm, all city goods, train+flight animation, original inventory, city purchase, 40-coin plots, cloud revision and reload, guest isolated.');
}finally{await browser.close();server.close()}
