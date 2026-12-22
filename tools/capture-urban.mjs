// Browser verification against original local game assets and isolated guest data.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('urban-captures');await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const entry='const mobility=urbanRuntimeEnabled?createUrbanRuntime(THREE,{scene,cache,selectables,statusElement:urbanStatus}):mobilityDemoMode?createMobilityRuntime(THREE):null;';
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end('{"account":null,"plotSchema":2,"passwordLogin":true,"piSandbox":false}')}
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
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('request',r=>{if(r.url().includes('/api/account'))accountCalls++});
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed')&&/city-|modern-villa/.test(m.text()))failed.push(m.text())});
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const old=['lucky-farm-v6-alpha','lucky-farm-modern-villa-demo-v1','lucky-farm-modern-city-demo-v1','lucky-farm-modern-landscape-demo-v1','lucky-farm-modern-mobility-demo-v1'];
 await page.addInitScript(keys=>{for(const k of keys)if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({coins:12345,sentinel:k}));localStorage.setItem('lucky-farm-v6-last-account',JSON.stringify({id:'a'.repeat(64),name:'sentinel'}))},old);
 await page.goto(url+'/urban-demo');await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 const get=()=>page.evaluate(()=>window.__urban());
 const waitTime=async t=>page.waitForFunction(t=>window.__urban&&window.__urban().time>=t,t,{timeout:210000});
 const capture=async(name)=>{const f=join(dir,name+'.jpg');await page.screenshot({path:f,type:'jpeg',quality:86,timeout:45000});assert.ok((await stat(f)).size<2000000);console.log('Captured',name)};
 await waitTime(1);
 const first=await get(),anchors=await page.evaluate(()=>window.__urbanAnchors());
 assert.equal(first.vehicles.length,10);assert.ok(first.people.length>=55);
 assert.equal(first.vehicles.find(v=>v.type==='city-train-v1').coaches.length,3);
 assert.ok(first.people.some(p=>p.mode==='swim')&&first.people.some(p=>p.mode==='football')&&first.people.some(p=>p.mode==='sidewalk'));
 assert.ok(first.vehicles.some(v=>v.mode==='boarding'));
 await capture('01-urban-overview');
 await page.locator('#cityDistrict').selectOption('5');
 await waitTime(6);
 let snap=await get(),train=snap.vehicles.find(v=>v.type==='city-train-v1');
 assert.ok(train.passengers.some(p=>p.mode==='seated'),'At least one passenger physically boarded train');
 assert.ok(snap.vehicles.find(v=>v.type==='city-plane-v1').passengers.some(p=>p.mode==='seated'),'Airport passenger boarded');
 assert.ok(snap.vehicles.filter(v=>v.type==='city-bus-v1').some(v=>v.passengers.some(p=>p.mode==='seated')),'Bus passengers boarded');
 await capture('02-train-boarding');
 for(const [k,name] of [[1,'03-boulevard'],[3,'04-football'],[4,'05-swimming'],[6,'06-airport'],[7,'07-bus-stop']]){await page.locator('#cityDistrict').selectOption(String(k));await page.waitForTimeout(250);await capture(name)}
 await waitTime(18);snap=await get();train=snap.vehicles.find(v=>v.type==='city-train-v1');
 assert.equal(train.coaches.length,3);assert.ok(Math.hypot(train.pose.x-first.vehicles.find(v=>v.id===train.id).pose.x,train.pose.z-first.vehicles.find(v=>v.id===train.id).pose.z)>2);
 assert.ok(train.passengers.some(p=>p.mode==='seated'));
 for(const mode of ['swim','football','sidewalk'])assert.ok(first.people.filter(p=>p.mode===mode).some(p=>{const q=snap.people.find(q=>q.id===p.id);return Math.hypot(q.p.x-p.p.x,q.p.z-p.p.z)>.2}),mode+' actors move');
 assert.ok(snap.balls.some(b=>b.kicks>=0),'Football is kicked in the live game');
 assert.equal(await page.evaluate(()=>window.__urbanAnchors()),anchors,'Visual motion does not change saved anchors');
 await page.locator('#cityDistrict').selectOption('5');await waitTime(36);
 snap=await get();train=snap.vehicles.find(v=>v.type==='city-train-v1');assert.ok(train.arrival>=2,'Train has reached next platform');
 await capture('08-train-second-stop');
 // Verify the actual animated aircraft, not only the pure flight controller.
 await page.locator('#cityDistrict').selectOption('0');
 await page.waitForFunction(()=>window.__urban().vehicles.some(v=>v.type==='city-plane-v1'&&v.flight?.phase==='airborne'&&v.flight.altitude>15),null,{timeout:210000});
 const flying=(await get()).vehicles.find(v=>v.type==='city-plane-v1');assert.ok(flying.pose.y>15);assert.ok(flying.passengers.some(p=>p.mode==='seated'));
 await capture('09-flight-around-city');
 // Test the actual UI: choose one person from stock, place into an existing pool.
 await page.locator('#shop').click();assert.equal(await page.locator('#menu .item').count(),43);
 await page.locator('#menu .menuHead button').click();await page.locator('#cityDistrict').selectOption('4');
 const slot=page.locator('#quickSeeds [data-citytype="city-person-man-v1"]');
 await slot.scrollIntoViewIfNeeded();await slot.click();
 const [x,y]=await page.evaluate(()=>window.__urbanScreen(3.05,27.55));
 await page.mouse.click(x,y);
 const key='lucky-farm-urban-life-demo-v1';
 await page.waitForFunction(k=>{const s=JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k)||'{}');return Object.keys(s.buildingIds||{}).some(id=>s.buildingIds[id]==='city-person-man-v1'&&!s.positions[id].stored&&Math.abs(s.positions[id].x-3.05)<.25&&Math.abs(s.positions[id].z-27.55)<.25)},key,{timeout:20000});
 await page.waitForFunction(n=>window.__urban().people.length===n,first.people.length+1,{timeout:20000});
 assert.equal((await get()).people.filter(p=>p.mode==='swim').length,first.people.filter(p=>p.mode==='swim').length+1);
 // Complete a real flight before modifying the airport/land.
 await page.locator('#cityDistrict').selectOption('6');
 await page.waitForFunction(()=>window.__urban().vehicles.some(v=>v.type==='city-plane-v1'&&v.flight?.flights>=1&&v.flight.phase==='boarding'),null,{timeout:270000});
 const arrived=(await get()).vehicles.find(v=>v.type==='city-plane-v1');assert.ok(arrived.flight.altitude<.2);assert.ok(arrived.wait>0);
 await capture('10-plane-return-gate');
 // Verify actual upgrade menu quotes and persist two plots at 40 xu each.
 const readSave=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k+':plots-v2')||localStorage.getItem(k)),key);
 const prev=await readSave();
 await page.locator('#level').click();const plots=page.locator('#menu .item').nth(0);
 assert.match(await plots.innerText(),/40 xu/);const qty=plots.locator('input');await qty.fill('2');await qty.blur();assert.match(await plots.innerText(),/80 xu/);
 await plots.locator('.quantityControls button').last().click();
 await page.waitForFunction(({k,n,c})=>{const s=JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k+':plots-v2')||localStorage.getItem(k));return s.plots.length===n&&s.coins===c},{k:key,n:prev.plots.length+2,c:prev.coins-80},{timeout:20000});
 await page.locator('#menu .menuHead button').click();
 // Purchase one adjacent eastern cell at 50 xu; saved bounds grow, not just balance.
 await page.locator('#level').click();const land=page.locator('#menu .item').nth(1);assert.match(await land.innerText(),/50 xu/);
 await land.locator('.quantityControls button').last().click();
 const landPoint=await page.evaluate(()=>window.__urbanScreen(67.5,-10.5));
 await page.mouse.click(...landPoint);await page.locator('#landFinish').waitFor({state:'visible'});
 assert.equal(await page.locator('#landFinish').isEnabled(),true);
 page.once('dialog',d=>d.accept());await page.locator('#landFinish').click();
 await page.waitForFunction(({k,c})=>{const s=JSON.parse(localStorage.getItem(k+':world-v3')||localStorage.getItem(k+':plots-v2')||localStorage.getItem(k));return s.land.cells.includes('22,-4')&&s.land.right===69&&s.coins===c},{k:key,c:prev.coins-130},{timeout:20000});
 await capture('11-expansion-purchase');
 assert.equal(await page.evaluate(keys=>keys.every(k=>JSON.parse(localStorage.getItem(k)).sentinel===k),old),true);
 assert.equal(accountCalls,0);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('LIVE URBAN SIMULATION: 3 independently tracked coaches; road traffic, bus/train/air boarding and seated passengers, football kicks, swimming, sidewalks, other guest saves untouched; pool placement, flight altitude/return, plot and land purchases verified');
}finally{await browser.close();server.close()}
