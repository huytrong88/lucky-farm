// Listing screenshots: render real local game assets, synthetic guest progress,
// no production network, accounts or databases. The mock config only supplies
// guest mode, and the Three.js code is the same pinned version as production.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('villa-captures');
await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({account:null,plotSchema:2,passwordLogin:true,piSandbox:false}))}
  const name=path==='/'||path==='/villa-demo'?'/game-3d.html':path;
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
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed'))console.warn(m.text())});
 await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 await page.addInitScript(()=>{
  if(!localStorage.getItem('lucky-farm-v6-alpha'))localStorage.setItem('lucky-farm-v6-alpha','{"coins":54321,"sentinel":"untouched"}');
  localStorage.setItem('lucky-farm-v6-last-account',JSON.stringify({id:'a'.repeat(64),name:'sentinel'}));
 });
 await page.goto(url+'/villa-demo');
 await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 await page.waitForTimeout(1000);
 assert.equal(await page.locator('#accountButton').textContent(),'🏡 Demo');
 assert.equal(await page.locator('canvas').count()>0,true);
 const capture=async name=>{const path=join(dir,name+'.jpg');await page.screenshot({path,type:'jpeg',quality:88,animations:'disabled',timeout:30000});assert.ok((await stat(path)).size<=1000000);console.log('captured ',path)};
 await capture('01-villa-in-farm');
 await page.locator('#shop').click();
 await page.locator('#menu .tabs button').filter({hasText:'Công trình'}).click();
 const villa=page.locator('#menu .item').filter({hasText:'Biệt thự hiện đại'});
 await villa.locator('input').fill('2');
 await capture('02-villa-shop');
 await villa.getByRole('button',{name:'Mua',exact:true}).click();
 await page.waitForFunction(()=>{const raw=localStorage.getItem('lucky-farm-modern-villa-demo-v1');if(!raw)return false;return Object.values(JSON.parse(raw).buildingIds||{}).filter(x=>x==='modern-villa-v1').length===4});
 await page.locator('#menu .menuHead button').click();
 await page.locator('#inventory').click();
 await page.locator('#menu .tabs button').filter({hasText:'Công trình'}).click();
 assert.match(await page.locator('#menu .item').filter({hasText:'Biệt thự hiện đại'}).innerText(),/Trong kho: 3/);
 await capture('03-villa-inventory');
 await page.locator('#menu .menuHead button').click();
 await page.reload();
 await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 // Existing save key + remembered login cannot be read or overwritten by the preview.
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-v6-alpha')).coins),54321);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lucky-farm-v6-last-account')).name),'sentinel');
 assert.equal(await page.locator('#quickSeeds .slot').filter({hasText:'Biệt thự hiện đại'}).locator('.qty').textContent(),'×3');
 assert.equal(accountCalls,0);assert.deepEqual(errors,[]);
 console.log('ACTUAL GAME: demo isolated; villa rendered, quantity purchase, storage, quick inventory and reload verified');
}finally{await browser.close();server.close()}
