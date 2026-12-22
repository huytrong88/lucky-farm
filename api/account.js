import {randomBytes,createHash,timingSafeEqual,scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {json,redis,user,fail} from './_shared.js';
import {netKey,STATE_CAS,readGiftState,sendGift,indexGiftAccount,lookupGiftRecipient} from './gifts-core.js';
import {validPlotCount,hasVariablePlots,worldSchemaRequired} from '../plot-rules.js';
import {validGiftNet} from '../gift-rules.js';
import {listFriends,searchFriend,mutateFriend,visitFriend} from './friends-core.js';
import {createSessions,sessionCookie,COOKIE_TTL} from './session-core.js';
import {initializeNewLanguage,getAccountLanguage,putAccountLanguage} from './language-core.js';
import {requestPiMode,modeAcceptsAccount} from '../pi-mode.js';
import {createPairCode,resolvePiIdentity} from './pi-link-core.js';
const sessions=createSessions(redis);
const derive=promisify(scrypt);const KDF={N:32768,r:8,p:3,maxmem:64*1024*1024};
const err=(status,message)=>Object.assign(new Error(message),{status});
const hash=v=>createHash('sha256').update(v).digest('hex');
function sameOrigin(req){const origin=req.headers.origin;let good=false;try{good=new URL(origin).host===req.headers.host&&new URL(origin).protocol==='https:'}catch{}if(!good||req.headers['x-lucky-request']!=='1')throw err(403,'Yêu cầu không hợp lệ')}
function stateKey(u){return 'luckyfarm:v6:state:'+u.id}
async function session(req,required=true){
 const a=await sessions.session(req,false);
 if(modeAcceptsAccount(a,requestPiMode(req)))return a;
 if(!required)return null;
 throw err(401,'Phiên đăng nhập đã hết hạn');
}
function localCredentials(body,register){const username=typeof body.username==='string'?body.username.trim().toLowerCase():'';const password=body.password;if(!/^[a-z0-9_]{3,24}$/.test(username))throw err(400,'Tên đăng nhập từ 3–24 ký tự: a-z, 0-9, dấu gạch dưới');if(typeof password!=='string'||password.length<8||password.length>128||Buffer.byteLength(password,'utf8')>512)throw err(register?400:401,register?'Mật khẩu cần từ 8–128 ký tự':'Sai tên đăng nhập hoặc mật khẩu');return {username,password}}
const LIMIT="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
async function throttle(key,limit,seconds){const n=await redis(['EVAL',LIMIT,'1','luckyfarm:v6:rate:'+hash(key),String(seconds)]);if(Number(n)>limit)throw err(429,'Quá nhiều yêu cầu. Vui lòng thử lại sau.')}
function ipOf(req){return String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim().slice(0,100)}
async function credentialsAccount(req,register){const {username,password}=localCredentials(req.body||{},register);const ip=ipOf(req);await throttle('ip:'+ip,30,900);await throttle((register?'register:':'login:')+username,register?5:10,900);if(register)await throttle('signup-ip:'+ip,8,3600);const key='luckyfarm:v6:credentials:'+username;const salt=register?randomBytes(16).toString('hex'):null;if(register){const digest=await derive(password,salt,64,KDF);const record={salt,digest:digest.toString('hex'),createdAt:Date.now()};const result=await redis(['SET',key,JSON.stringify(record),'NX']);if(result!=='OK')throw err(409,'Tên đăng nhập đã được sử dụng')}else{const raw=await redis(['GET',key]);const record=raw?JSON.parse(raw):null;const expected=record?Buffer.from(record.digest,'hex'):Buffer.alloc(64);const actual=await derive(password,record?.salt||'00000000000000000000000000000000',64,KDF);if(!record||expected.length!==64||!timingSafeEqual(actual,expected))throw err(401,'Sai tên đăng nhập hoặc mật khẩu')}return {uid:username,name:username}}
function valid(s){return s&&typeof s==='object'&&!Array.isArray(s)&&Number.isSafeInteger(s.coins)&&s.coins>=0&&s.coins<1e12&&Number.isSafeInteger(s.xp)&&s.xp>=0&&s.xp<1e12&&validPlotCount(s)&&s.plots.every(p=>p===null||(p&&Number.isInteger(p.type)&&p.type>=0&&p.type<10&&Number.isFinite(p.at)))&&Array.isArray(s.stock)&&s.stock.length>=5&&s.stock.length<=10&&s.stock.every(n=>Number.isSafeInteger(n)&&n>=0)&&validGiftNet(s.giftNet??0)&&JSON.stringify(s).length<=350000}
export default async function handler(req,res){
try{
const action=req.query.action||'config', method=req.method;
if(method!=='GET')sameOrigin(req);
if(action==='config'&&method==='GET'){return json(res,200,{passwordLogin:!requestPiMode(req),plotSchema:2,worldSchema:3,upgradeSchema:process.env.VERCEL_ENV==='preview'?0:1,piSandbox:process.env.PI_SANDBOX==='true',account:await session(req,false)})}
if((action==='login'||action==='register')&&method==='POST'){
const {provider,credential,pairCode}=req.body||{};let account;
if(provider==='password'){if(requestPiMode(req))throw err(403,'Trong Pi chỉ đăng nhập bằng Pi Network');const {uid,name}=await credentialsAccount(req,action==='register');account={id:hash(provider+':'+uid),provider,name:String(name).slice(0,120)}}
else if(provider==='pi'&&action==='login'){if(typeof credential!=='string'||credential.length>16000)throw err(400,'Thiếu thông tin xác thực Pi');await throttle('pi-ip:'+ipOf(req),30,900);const verified=await user({headers:{authorization:'Bearer '+credential}});account=await resolvePiIdentity(redis,verified,pairCode)}
else throw err(400,'Nhà cung cấp không hợp lệ');
// Preference initialization is not allowed to block an otherwise valid login.
try{await initializeNewLanguage(redis,account,action==='register')}catch{}
await indexGiftAccount(redis,account);
const webview=req.body?.sessionMode==='webview';
/* Fetch the authenticated snapshot before handing off. Avoid initializing a
   new farm merely because an embedded browser failed to retain the cookie. */
const cloud=webview?await readGiftState(redis,account.id):undefined;
if(cloud&&worldSchemaRequired(cloud.state)&&req.headers['x-lucky-world-schema']!=='3')throw err(426,'Vui lòng tải lại game để cập nhật đô thị. Tiến độ được giữ nguyên.');
if(cloud&&hasVariablePlots(cloud.state)&&req.headers['x-lucky-plot-schema']!=='2')throw err(426,'Vui lòng tải lại game để cập nhật ô ruộng. Tiến độ được giữ nguyên.');
const {token,ticket}=await sessions.login(req,account,webview);
res.setHeader('Set-Cookie',sessionCookie(token,COOKIE_TTL));
return json(res,200,webview?{account,cloud,ticket}:{account});
}
if(action==='pi-pair-code'&&method==='POST'){
 if(requestPiMode(req))throw err(403,'Tạo mã liên kết trên bản Web');
 const a=await session(req);if(a.provider!=='password'||req.body?.accountId!==a.id)throw err(403,'Chỉ tài khoản Web mới có thể tạo mã liên kết');
 await throttle('pair:'+a.id,5,600);
 const verified=await credentialsAccount({...req,body:{username:a.name,password:req.body?.password}},false);
 if(hash('password:'+verified.uid)!==a.id)throw err(401,'Tài khoản đã thay đổi');
 return json(res,200,await createPairCode(redis,a));
}
if(action==='session-resume'&&method==='POST'){
 await throttle('resume-ip:'+ipOf(req),60,60);return json(res,200,await sessions.resume(req.body?.ticket,requestPiMode(req)?'pi':null));
}
if(action==='session-handoff'&&method==='POST'){
 const u=await session(req);await throttle('handoff:'+u.id,30,60);return json(res,200,{ticket:await sessions.handoff(req)});
}
if(action==='logout'&&method==='POST'){await sessions.revoke(req);res.setHeader('Set-Cookie',sessionCookie('',0));return json(res,200,{ok:true})}
if(action==='language'&&method==='GET'){const u=await session(req);return json(res,200,await getAccountLanguage(redis,u))}
if(action==='language'&&method==='PUT'){const u=await session(req);await throttle('language:'+u.id,60,60);return json(res,200,await putAccountLanguage(redis,u,req.body))}
if(action==='state'&&method==='GET'){const u=await session(req);const data=await readGiftState(redis,u.id);if(worldSchemaRequired(data.state)&&req.headers['x-lucky-world-schema']!=='3')throw err(426,'Vui lòng tải lại game để cập nhật đô thị. Tiến độ được giữ nguyên.');if(hasVariablePlots(data.state)&&req.headers['x-lucky-plot-schema']!=='2')throw err(426,'Vui lòng tải lại game để cập nhật ô ruộng. Tiến độ được giữ nguyên.');return json(res,200,data)}
if(method==='POST'&&['friends-list','friend-search','friend-invite','friend-accept','friend-remove','friend-visit'].includes(action)){
 const u=await session(req);await throttle('friends:'+u.id,60,60);const body=req.body||{};
 if(action==='friends-list')return json(res,200,await listFriends(redis,u,body));
 if(action==='friend-search')return json(res,200,await searchFriend(redis,u,body));
 if(action==='friend-visit')return json(res,200,await visitFriend(redis,u,body));
 await throttle('friend-edit:'+u.id,20,60);
 return json(res,200,await mutateFriend(redis,u,body,action.slice(7)));
}
if(action==='gift-lookup'&&method==='POST'){const u=await session(req);await throttle('gift-lookup:'+u.id,30,60);return json(res,200,await lookupGiftRecipient(redis,u,req.body))}
if(action==='gift'&&method==='POST'){const u=await session(req);await throttle('gift:'+u.id,40,60);return json(res,200,await sendGift(redis,u,req.body))}
if(action==='state'&&method==='PUT'){const u=await session(req),{state,rev,accountId,writeId}=req.body||{};if(accountId!==u.id)throw err(409,'Tài khoản đã thay đổi. Tải lại trang.');if(worldSchemaRequired(state)&&req.headers['x-lucky-world-schema']!=='3')throw err(426,'Vui lòng tải lại game để cập nhật đô thị. Tiến độ được giữ nguyên.');if(hasVariablePlots(state)&&req.headers['x-lucky-plot-schema']!=='2')throw err(426,'Vui lòng tải lại game để cập nhật ô ruộng.');if(!valid(state)||!Number.isSafeInteger(rev)||rev<0)throw err(400,'Dữ liệu nông trại không hợp lệ');if(writeId!==undefined&&(typeof writeId!=='string'||!/^[a-zA-Z0-9-]{16,100}$/.test(writeId)))throw err(400,'Mã lưu không hợp lệ');const next=rev+1,writeHash=hash(JSON.stringify({rev,state}));const n=await redis(['EVAL',STATE_CAS,'2',stateKey(u),netKey(u.id),String(rev),JSON.stringify({rev:next,state,writeId:writeId||null,writeHash}),writeId||'',writeHash,req.headers['x-lucky-plot-schema']==='2'?'2':'',req.headers['x-lucky-world-schema']==='3'?'3':'']);if(Number(n)===-5)throw err(426,'Vui lòng tải lại game để cập nhật đô thị. Tiến độ được giữ nguyên.');if(Number(n)===-4)throw err(426,'Vui lòng tải lại game để cập nhật ô ruộng. Tiến độ được giữ nguyên.');if(Number(n)!==next)throw err(409,'Tiến độ đã thay đổi trên thiết bị khác. Không ghi đè.');return json(res,200,{rev:next,writeId:writeId||null})}
return json(res,405,{error:'Không hỗ trợ yêu cầu'});
}catch(e){fail(res,e)}
}
