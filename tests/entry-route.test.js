import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('Pi verified production domain opens Lucky Farm 3D; exact root redirect leaves API, assets and verification file alone',()=>{
 const config=JSON.parse(read('vercel.json'));
 assert.equal(config.redirects.find(r=>r.source==='/').destination,'/game-3d.html');
 assert.deepEqual(config.rewrites,[{source:'/pi',destination:'/game-3d.html'},{source:'/villa-demo',destination:'/game-3d.html'},{source:'/city-demo',destination:'/game-3d.html'},{source:'/landscape-demo',destination:'/game-3d.html'},{source:'/mobility-demo',destination:'/game-3d.html'},{source:'/urban-demo',destination:'/game-3d.html'}]);assert.ok(!config.routes);
 const html=read('game-3d.html');
 assert.match(html,/data-version="6\.0\.93"/);
 assert.match(html,/Pi\.init\(\{version:'2\.0',sandbox:accountConfig\.piSandbox\}/);
 assert.match(html,/session-resume/);
 assert.match(read('index.html'),/<title>Lucky Farm v3\.0<\/title>/);
});
