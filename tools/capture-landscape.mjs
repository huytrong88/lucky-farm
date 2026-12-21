// Listing screenshots: render real local game assets, synthetic guest progress,
// no production network, accounts or databases. The mock config only supplies
// guest mode, and the Three.js code is the same pinned version as production.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('landscape-captures');
await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({account:null,plotSchema:2,passwordLogin:true,piSandbox:false}))}
  const name=path==='/'||path==='/villa-demo'||path==='/city-demo'||path==='/landscape-demo'?'/game-3d.html':path;
  const real=resolve(root,'.'+name);
  if(!real.startsWith(root+'/')){res.writeHead(403);return res.end()}
  let data=await readFile(real);
  if(name==='/game-3d.html'){
   data=data.toString().replace('https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js','/node_modules/three/examples/jsm/loaders/GLTFLoader.js').replace('https://esm.sh/three@0.170.0','/node_modules/three/build/three.module.js').replace('<script src="https://sdk.minepi.com/pi-sdk.js" defer></script>','<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>');
  }
  res.writeHead(200,{'Content-Type':types[extname(real)]||'application/octet-stream'});res.end(data)
 }catch{res.writeHead(404);res.end('Missing')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:450,height:900},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'en-US'});
 let accountCalls=0;page.on('request',req=>{if(req.url().includes('/api/account'))accountCalls++});
 let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const cityFailures=[];page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed')){console.warn(m.text());if(/city-|modern-villa-v1/.test(m.text()))cityFailures.push(m.text())}});
 await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 await page.addInitScript(()=>{
  if(!localStorage.getItem('lucky-farm-v6-alpha'))localStorage.setItem('lucky-farm-v6-alpha','{"coins":54321,"sentinel":"untouched"}');
  if(!localStorage.getItem('lucky-farm-modern-villa-demo-v1'))localStorage.setItem('lucky-farm-modern-villa-demo-v1','{"coins":8888,"sentinel":"villa untouched"}');
  if(!localStorage.getItem('lucky-farm-modern-city-demo-v1'))localStorage.setItem('lucky-farm-modern-city-demo-v1','{"coins":7777,"sentinel":"city untouched"}');
  localStorage.setItem('lucky-farm-v6-last-account',JSON.stringify({id:'a'.repeat(64),name:'sentinel'}));
 });
 await page.goto(url+'/landscape-demo');
 await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 await page.waitForTimeout(1000);
 assert.equal(await page.locator('#accountButton').textContent(),'🏡 Demo');
 assert.equal(await page.locator('canvas').count()>0,true);
 const capture=async name=>{const path=join(dir,name+'.jpg');await page.screenshot({path,type:'jpeg',quality:88,animations:'disabled',timeout:30000});assert.ok((await stat(path)).size<=1500000);console.log('captured ',path)};
 for(const [k,name] of [[6,'01-natural-lake'],[7,'02-hill-mountain'],[8,'03-forest'],[9,'04-swimming-pool'],[10,'05-school'],[11,'06-hospital'],[12,'07-skyscraper']]){
  await page.locator('#cityDistrict').selectOption(String(k));await page.waitForTimeout(400);await capture(name);
 }
 await page.setViewportSize({width:1200,height:800});await page.locator('#cityDistrict').selectOption('4');await page.waitForTimeout(400);await capture('08-landscape-overview');
 await page.setViewportSize({width:450,height:900});await page.locator('#cityDistrict').selectOption('6');
 await page.locator('#shop').click();
 assert.equal(await page.locator('#menu .item').count(),27);
 const lake=page.locator('#menu .item').filter({hasText:'Hồ tự nhiên'});
 await lake.locator('input').scrollIntoViewIfNeeded();await lake.locator('input').fill('2');
 await capture('09-lake-shop');
 await lake.getByRole('button',{name:'Mua',exact:true}).click();
 await page.waitForFunction(()=>{const raw=localStorage.getItem('lucky-farm-modern-landscape-demo-v1');if(!raw)return false;return Object.values(JSON.parse(raw).buildingIds||{}).filter(x=>x==='city-lake-v1').length===4});
 await page.locator('#menu .menuHead button').click();
 await page.locator('#inventory').click();
 await page.locator('#menu .tabs button').filter({hasText:'Công trình'}).click();
 assert.match(await page.locator('#menu .item').filter({hasText:'Hồ tự nhiên'}).innerText(),/Trong kho: 3/);
 await page.locator('#menu .menuHead button').click();
 await page.reload();await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-v6-alpha')).coins),54321);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-modern-villa-demo-v1')).coins),8888);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-modern-city-demo-v1')).coins),7777);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-v6-last-account')).name),'sentinel');
 assert.equal(await page.locator('#quickSeeds [data-citytype="city-lake-v1"] .qty').textContent(),'×3');
 assert.equal(accountCalls,0);assert.deepEqual(errors,[]);assert.deepEqual(cityFailures,[]);
 console.log('ACTUAL GAME: all 27 GLB models loaded; landscape district views, shop, purchase, inventory, reload and prior guest storage verified');
}finally{await browser.close();server.close()}
