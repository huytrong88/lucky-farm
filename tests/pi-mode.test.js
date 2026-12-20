import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {isPiMode,requestPiMode,modeAcceptsAccount} from '../pi-mode.js';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('Pi app context is recognized without changing normal web requests',()=>{
 for(const mode of [{userAgent:'Mozilla/5.0 PiBrowser/1.12'},{hostname:'luckyfarm1234.pinet.com'},{pathname:'/pi'},{pathname:'/pi/'},{explicit:true}])assert.equal(isPiMode(mode),true);
 for(const mode of [{hostname:'lucky-farm-ten.vercel.app',pathname:'/game-3d.html'},{hostname:'fakepinet.com'},{pathname:'/pilot'},{pathname:'/pi/assets/foo'}])assert.equal(isPiMode(mode),false);
 for(const headers of [{'x-lucky-mode':'pi'},{'user-agent':'PiBrowser'},{host:'luckyfarm1234.pinet.com'},{referer:'https://lucky-farm-ten.vercel.app/pi'}])assert.equal(requestPiMode({headers}),true);
 assert.equal(requestPiMode({headers:{host:'lucky-farm-ten.vercel.app',referer:'https://lucky-farm-ten.vercel.app/game-3d.html'}}),false);
 assert.equal(modeAcceptsAccount({id:'pass',provider:'password'},true),false);assert.equal(modeAcceptsAccount({id:'pi',provider:'pi'},true),true);
 assert.equal(modeAcceptsAccount({id:'pass',provider:'password'},false),true);assert.equal(modeAcceptsAccount(null,false),false);
});
test('Pi view uses SDK only, while web account forms, pairing and legal links remain available',()=>{
 const html=read('game-3d.html'),api=read('api/account.js');
 assert.match(html,/if\(!piOnlyMode\)\{passwordForm.hidden=false;return\}/);assert.match(html,/if\(loginBusy\|\|piOnlyMode\)return/);
 assert.match(html,/Pi.authenticate\(\['username'\]/);
 assert.match(api,/if\(requestPiMode\(req\)\)throw err\(403,'Trong Pi/);assert.match(api,/passwordLogin:!requestPiMode/);
 assert.match(api,/sessions.resume\(req.body\?\.ticket,requestPiMode\(req\)\?'pi':null\)/);
 assert.match(html,/href="\/privacy\.html"/);assert.match(html,/href="\/terms\.html"/);assert.match(html,/id="legacyWebExport"/);
 assert.match(html,/const accountKey=a=>'lucky-farm-v6-account:'\+a.id/);
 for(const path of ['privacy.html','terms.html']){const s=read(path);assert.match(s,/huytrong88@gmail\.com/);assert.match(s,/id="en"/);assert.match(s,/id="vi"/);assert.match(s,/lang="vi"/)}
});
test('linking core only writes independent mapping and expiring code keys',()=>{
 const s=read('api/pi-link-core.js');
 assert.match(s,/sha\('pi:'\+verified.uid\)/);assert.match(s,/pi-identity-v1/);assert.match(s,/pi-linked-web-v1/);assert.match(s,/pi-pair-code-v1/);
 assert.match(s,/randomBytes\(32\)/);assert.match(s,/redis.call\('MSET',KEYS\[2\],ARGV\[1\],KEYS\[9\],ARGV\[2\]\)/);
 assert.match(s,/redis.call\('DEL',KEYS\[1\]\)/);assert.match(s,/EXISTS',KEYS\[2\],KEYS\[3\],KEYS\[4\],KEYS\[5\],KEYS\[6\],KEYS\[7\],KEYS\[8\]/);
 assert.match(read('api/account.js'),/await user\(\{headers:\{authorization:'Bearer '\+credential\}\}\);account=await resolvePiIdentity/);
});
