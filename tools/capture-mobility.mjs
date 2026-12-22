// Local synthetic guest-only browser test. No production network or accounts.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('mobility-captures');
await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({account:null,plotSchema:2,passwordLogin:true,piSandbox:false}))}
  const name=['/','/villa-demo','/city-demo','/landscape-demo','/mobility-demo'].includes(path)?'/game-3d.html':path;
  const real=resolve(root,'.'+name);
  if(!real.startsWith(root+'/')){res.writeHead(403);return res.end()}
  let data=await readFile(real);
  if(name==='/game-3d.html'){
   data=data.toString().replace('https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js','/node_modules/three/examples/jsm/loaders/GLTFLoader.js').replace('https://esm.sh/three@0.170.0','/node_modules/three/build/three.module.js').replace('<script src="https://sdk.minepi.com/pi-sdk.js" defer></script>','<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>');
   // Inject read-only observation into test server, never into deployed app.
   data=data.replace('const mobility=urbanDemoMode?createUrbanRuntime(THREE,{scene,cache,selectables,statusElement:urbanStatus}):mobilityDemoMode?createMobilityRuntime(THREE):null;',`const mobility=urbanDemoMode?createUrbanRuntime(THREE,{scene,cache,selectables,statusElement:urbanStatus}):mobilityDemoMode?createMobilityRuntime(THREE):null;
   window.__mobilityTest=()=>[...placed].filter(([id,o])=>decor[id]?.buildingType).map(([id,o])=>{const c=new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());const lamps=[];o.traverse(m=>{if(m.isMesh&&['red','yellow','leaf'].includes(m.material?.name))lamps.push([m.material.name,m.material.emissiveIntensity])});return {id,type:decor[id].buildingType,anchor:{...game.positions[id]},x:c.x,z:c.z,lamps}});
   window.__mobilityScreen=(x,z)=>{const p=new THREE.Vector3(x,0,z).project(camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]};`);
  }
  res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream'});res.end(data)
 }catch{res.writeHead(404);res.end('Missing')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:800},deviceScaleFactor:1,locale:'vi-VN'});
 let accountCalls=0;page.on('request',req=>{if(req.url().includes('/api/account'))accountCalls++});
 const errors=[],failed=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed')&&/city-|modern-villa/.test(m.text()))failed.push(m.text())});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const oldKeys=['lucky-farm-v6-alpha','lucky-farm-modern-villa-demo-v1','lucky-farm-modern-city-demo-v1','lucky-farm-modern-landscape-demo-v1'];
 await page.addInitScript(keys=>{for(const k of keys)localStorage.setItem(k,JSON.stringify({coins:54321,sentinel:k}));localStorage.setItem('lucky-farm-v6-last-account',JSON.stringify({id:'a'.repeat(64),name:'sentinel'}))},oldKeys);
 await page.goto(url+'/mobility-demo');
 await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal(await page.locator('#accountButton').textContent(),'🏡 Demo');
 const get=()=>page.evaluate(()=>window.__mobilityTest());
 const first=await get();
 const movingTypes=['city-car-v1','city-bus-v1','city-plane-v1','city-train-v1','city-person-man-v1','city-person-woman-v1','city-person-child-v1','city-person-dress-v1','city-person-elder-v1'];
 const phases=new Set();
 for(let i=0;i<4;i++){await page.waitForTimeout(2200);const samples=await get();for(const s of samples.filter(s=>s.type==='city-traffic-light-v1'))phases.add(s.lamps.find(l=>l[1]>0)?.[0]);}
 const after=await get();
 for(const type of movingTypes){
  const a=first.find(o=>o.type===type),b=after.find(o=>o.id===a?.id);assert.ok(a&&b,type);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.05,'no movement: '+type);assert.deepEqual(a.anchor,b.anchor);
 }
 assert.ok(phases.size>=1&&[...phases].every(x=>['red','yellow','leaf'].includes(x)));
 const capture=async(name)=>{const path=join(dir,name+'.jpg');await page.screenshot({path,type:'jpeg',quality:86,timeout:30000});assert.ok((await stat(path)).size<2000000);console.log('Captured',name)};
 for(const [k,name] of [[17,'01-moving-city'],[13,'02-sports'],[14,'03-airport-runway'],[15,'04-electric-rail'],[16,'05-grass-people'],[4,'06-overview']]){
  await page.locator('#cityDistrict').selectOption(String(k));await page.waitForTimeout(300);await capture(name);
 }
 await page.locator('#shop').click();assert.equal(await page.locator('#menu .item').count(),40);
 const grass=page.locator('#menu .item').filter({hasText:'Thảm cỏ'});
 assert.match(await grass.innerText(),/30 xu/);
 await grass.locator('input').scrollIntoViewIfNeeded();await grass.locator('input').fill('2');await grass.getByRole('button',{name:'Mua',exact:true}).click();
 const key='lucky-farm-modern-mobility-demo-v1';
 await page.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k));return Object.values(s.buildingIds).filter(v=>v==='city-grass-v1').length===15},key);
 await page.locator('#menu .menuHead button').click();
 await page.locator('#cityDistrict').selectOption('16');
 const slot=page.locator('#quickSeeds [data-citytype="city-grass-v1"]');
 await slot.scrollIntoViewIfNeeded();await slot.click();
 const [x,z]=await page.evaluate(()=>window.__mobilityScreen(16.5,49.5));
 await page.mouse.click(x,z);await page.waitForTimeout(500);
 const count=await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k));return Object.keys(s.buildingIds).filter(id=>s.buildingIds[id]==='city-grass-v1'&&!s.positions[id].stored).length},key);
 assert.equal(count,13,'grass tile should place on modular grid');
 await page.reload();await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal(await page.evaluate(keys=>keys.every(k=>JSON.parse(localStorage.getItem(k)).sentinel===k),oldKeys),true);
 assert.equal(accountCalls,0);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('Actual browser: 40 GLB items, all vehicle and pedestrian types moving, saved anchors stable, modular grass purchase and placement, and prior guest storage isolated.');
}finally{await browser.close();server.close()}
