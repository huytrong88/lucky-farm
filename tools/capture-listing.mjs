// Listing screenshots: render real local game assets, synthetic guest progress,
// no production network, accounts or databases. The mock config only supplies
// guest mode, and the Three.js code is the same pinned version as production.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=resolve('listing-captures');
await mkdir(dir,{recursive:true});
const types={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/account'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({account:null,plotSchema:2,passwordLogin:true,piSandbox:false}))}
  const name=path==='/'?'/game-3d.html':path;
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
 let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Asset load failed'))console.warn(m.text())});
 await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 await page.addInitScript(()=>{
  // A fictional farm, never a real player. No account data or credentials.
  const now=Date.now(),types=[0,1,2,3,4,5,6,7,8];
  const plots=types.map((type,i)=>({type,at:now-3600000,last:now,duration:[300000,1500000,2700000,600000,120000,5400000,7200000,14400000,21600000][i],growth:([300000,1500000,2700000,600000,120000,5400000,7200000,14400000,21600000][i])*(i%3===0?1:.65),dryAt:now+3600000,pest:false,fed:false}));
  localStorage.setItem('lucky-farm-v6-alpha',JSON.stringify({coins:12000,xp:7600,balanceV2:true,cropCatalogV3:true,plots,stock:[28,13,15,14,32,9,3,8,10,1],seeds:[25,14,7,10,21,12,4,8,12,3],decor:[3,4,5,6,7,9,10,11],positions:{3:{x:9,z:-10},4:{x:-9,z:-10},5:{x:9,z:8},6:{x:9,z:0},7:{x:-9,z:8},9:{x:12,z:5},10:{x:-12,z:5},11:{x:0,z:-12}},land:{left:-18,right:18,top:-18,bottom:18,paid:0},supplies:[15,4,5],claimed:[],tilled:{},stats:{plant:40,harvest:32,sell:22,feed:12,product:8,decor:8}}));
 });
 await page.goto(url+'/game-3d.html');
 await page.locator('#loading').waitFor({state:'hidden',timeout:180000});
 assert.equal(await page.locator('canvas').count()>0,true);
 await page.locator('#languageSwitch [data-lang="en"]').click();
 await page.waitForFunction(()=>document.documentElement.lang==='en');
 await page.waitForTimeout(1000);
 const capture=async name=>{const path=join(dir,name+'.jpg');await page.screenshot({path,type:'jpeg',quality:83,animations:'disabled',timeout:30000});assert.ok((await stat(path)).size<=1000000);console.log('captured ',path,(await stat(path)).size)};
 await capture('01-farm');
 for(const [selector,name] of [['#shop','02-shop'],['#quests','03-quests'],['#animals','04-animals']]){
  await page.locator(selector).click({timeout:20000});await page.locator('#menu').waitFor({state:'visible'});await page.waitForTimeout(350);await capture(name);await page.locator('#menu .menuHead button').click();
 }
 assert.deepEqual(errors,[]);console.log('Screenshot captures rendered from the real game with no Pi or Redis connections');
}finally{await browser.close();server.close()}
