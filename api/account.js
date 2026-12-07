import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {OAuth2Client} from 'google-auth-library';
import {json,redis,user,fail} from './_shared.js';
const TTL=30*24*60*60, COOKIE='lf_session', NONCE='lf_nonce';
const oauth=new OAuth2Client();
const err=(status,message)=>Object.assign(new Error(message),{status});
const hash=v=>createHash('sha256').update(v).digest('hex');
const random=()=>randomBytes(32).toString('hex');
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')).filter(a=>a.length===2))}
function cookie(n,v,age){return n+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age}
function sameOrigin(req){const origin=req.headers.origin;let good=false;try{good=new URL(origin).host===req.headers.host&&new URL(origin).protocol==='https:'}catch{}if(!good||req.headers['x-lucky-request']!=='1')throw err(403,'Yêu cầu không hợp lệ')}
function stateKey(u){return 'luckyfarm:v6:state:'+u.id}
function sessionKey(t){return 'luckyfarm:v6:session:'+hash(t)}
async function session(req,required=true){const t=cookies(req)[COOKIE];const raw=t&&/^[a-f0-9]{64}$/.test(t)?await redis(['GET',sessionKey(t)]):null;if(!raw){if(required)throw err(401,'Phiên đăng nhập đã hết hạn');return null}return JSON.parse(raw)}
function valid(s){return s&&typeof s==='object'&&!Array.isArray(s)&&Number.isSafeInteger(s.coins)&&s.coins>=0&&s.coins<1e12&&Number.isSafeInteger(s.xp)&&s.xp>=0&&s.xp<1e12&&Array.isArray(s.plots)&&s.plots.length>=9&&s.plots.length<=117&&s.plots.length%9===0&&s.plots.every(p=>p===null||(p&&Number.isInteger(p.type)&&p.type>=0&&p.type<10&&Number.isFinite(p.at)))&&Array.isArray(s.stock)&&s.stock.length>=5&&s.stock.length<=10&&s.stock.every(n=>Number.isSafeInteger(n)&&n>=0)&&JSON.stringify(s).length<=350000}
const CAS="local raw=redis.call('GET',KEYS[1]); local rev=0; if raw then rev=cjson.decode(raw).rev end; if rev~=tonumber(ARGV[1]) then return -1 end; redis.call('SET',KEYS[1],ARGV[2]); return rev+1";
export default async function handler(req,res){
try{
const action=req.query.action||'config', method=req.method;
if(method!=='GET')sameOrigin(req);
if(action==='config'&&method==='GET'){
const nonce=random();res.setHeader('Set-Cookie',cookie(NONCE,nonce,600));
return json(res,200,{googleClientId:process.env.GOOGLE_CLIENT_ID||null,piSandbox:process.env.PI_SANDBOX==='true',nonce,account:await session(req,false)});
}
if(action==='login'&&method==='POST'){
const {provider,credential}=req.body||{};if(typeof credential!=='string'||credential.length>16000)throw err(400,'Thiếu thông tin xác thực');
let uid,name;
if(provider==='google'){
const clientId=process.env.GOOGLE_CLIENT_ID;if(!clientId)throw err(503,'Google chưa được cấu hình');
let p;try{p=(await oauth.verifyIdToken({idToken:credential,audience:clientId})).getPayload()}catch{throw err(401,'Google token không hợp lệ')}
const nonce=cookies(req)[NONCE];if(!nonce||typeof p?.nonce!=='string'||nonce.length!==p.nonce.length||!timingSafeEqual(Buffer.from(nonce),Buffer.from(p.nonce)))throw err(401,'Phiên Google đã hết hạn. Tải lại trang.');
if(!p.sub)throw err(401,'Google không trả về mã tài khoản');uid=p.sub;name=p.name||p.email||'Google';
}else if(provider==='pi'){
const verified=await user({headers:{authorization:'Bearer '+credential}});uid=verified.uid;name='@'+verified.username;
}else throw err(400,'Nhà cung cấp không hợp lệ');
const account={id:hash(provider+':'+uid),provider,name:String(name).slice(0,120)};
const token=random(),old=cookies(req)[COOKIE];if(old&&/^[a-f0-9]{64}$/.test(old))await redis(['DEL',sessionKey(old)]);
await redis(['SET',sessionKey(token),JSON.stringify(account),'EX',String(TTL)]);
res.setHeader('Set-Cookie',[cookie(COOKIE,token,TTL),cookie(NONCE,'',0)]);
return json(res,200,{account});
}
if(action==='logout'&&method==='POST'){const t=cookies(req)[COOKIE];if(t&&/^[a-f0-9]{64}$/.test(t))await redis(['DEL',sessionKey(t)]);res.setHeader('Set-Cookie',cookie(COOKIE,'',0));return json(res,200,{ok:true})}
if(action==='state'&&method==='GET'){const u=await session(req),raw=await redis(['GET',stateKey(u)]);return json(res,200,raw?JSON.parse(raw):{rev:0,state:null})}
if(action==='state'&&method==='PUT'){const u=await session(req),{state,rev}=req.body||{};if(!valid(state)||!Number.isSafeInteger(rev)||rev<0)throw err(400,'Dữ liệu nông trại không hợp lệ');const next=rev+1;const n=await redis(['EVAL',CAS,'1',stateKey(u),String(rev),JSON.stringify({rev:next,state})]);if(Number(n)!==next)throw err(409,'Tiến độ đã thay đổi trên thiết bị khác. Không ghi đè.');return json(res,200,{rev:next})}
return json(res,405,{error:'Không hỗ trợ yêu cầu'});
}catch(e){fail(res,e)}
}
