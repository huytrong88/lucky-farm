// Cookie sessions remain the default. A short memory-only session is available
// through a one-use, expiring handoff when an embedded browser drops cookies.
import {createHash,randomBytes} from 'node:crypto';
export const COOKIE='lf_session', COOKIE_TTL=30*24*60*60, MEMORY_TTL=6*60*60, HANDOFF_TTL=90;
const PREFIX='luckyfarm:v6:', validToken=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const hash=t=>createHash('sha256').update(t).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const sessionKey=t=>PREFIX+'session:'+hash(t);
const memoryKey=t=>PREFIX+'session-memory:'+hash(t);
const ticketKey=t=>PREFIX+'session-handoff:'+hash(t);
const expired=()=>Object.assign(Error('Phiên đăng nhập đã hết hạn'),{status:401});
const cookieToken=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')).filter(a=>a.length===2))[COOKIE];
const headerToken=req=>req.headers['x-lucky-session'];
export const sessionCookie=(token,age)=>COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
// Consume once, and revoke the session that authorized the transfer atomically.
// This also prevents a handoff from resurrecting a logged-out session.
export const CONSUME_TICKET="local t=redis.call('GET',KEYS[1]); if not t or t~=ARGV[1] then return false end; redis.call('DEL',KEYS[1]); if redis.call('EXISTS',KEYS[2])~=1 then return false end; redis.call('DEL',KEYS[2]); return t";
export function createSessions(redis,now=()=>Date.now()){
 const keyFor=(req)=>{const h=headerToken(req);if(h!==undefined)return validToken(h)?memoryKey(h):null;const t=cookieToken(req);return validToken(t)?sessionKey(t):null};
 async function info(req,required=true){
  const key=keyFor(req);let result=null;
  if(key){const raw=await redis(['GET',key]);if(raw){const v=JSON.parse(raw);const isMemory=headerToken(req)!==undefined;const account=isMemory?v.account:v;if(account?.id&&(!isMemory||Number.isFinite(v.expiresAt)&&v.expiresAt>now()))result={account,key,isMemory,expiresAt:isMemory?v.expiresAt:null}}}
  if(!result&&required)throw expired();return result;
 }
 async function revoke(req){const keys=new Set();const c=cookieToken(req),h=headerToken(req);if(validToken(c))keys.add(sessionKey(c));if(validToken(h))keys.add(memoryKey(h));if(keys.size)await redis(['DEL',...keys])}
 async function issueTicket(account,sourceKey,expiresAt){
  const ttl=Math.min(HANDOFF_TTL,Math.floor((expiresAt-now())/1000));if(ttl<1)throw expired();
  const ticket=random(),record={account,sourceKey,expiresAt};
  await redis(['SET',ticketKey(ticket),JSON.stringify(record),'EX',String(ttl)]);return ticket;
 }
 async function login(req,account,webview){
  const token=random(),key=sessionKey(token);await redis(['SET',key,JSON.stringify(account),'EX',String(COOKIE_TTL)]);
  const ticket=webview?await issueTicket(account,key,now()+MEMORY_TTL*1000):null;
  await revoke(req);return {token,ticket};
 }
 async function handoff(req){const s=await info(req);if(!s.isMemory)throw expired();return issueTicket(s.account,s.key,s.expiresAt)}
 async function resume(ticket,provider=null){
  if(!validToken(ticket))throw expired();const key=ticketKey(ticket),raw=await redis(['GET',key]);if(!raw)throw expired();
  const record=JSON.parse(raw);if(provider&&record.account?.provider!==provider)throw expired();if(!/^luckyfarm:v6:session(?:-memory)?:[a-f0-9]{64}$/.test(record.sourceKey))throw expired();
  if(!await redis(['EVAL',CONSUME_TICKET,'2',key,record.sourceKey,raw]))throw expired();
  const {account,expiresAt}=record,ttl=Math.min(MEMORY_TTL,Math.floor((expiresAt-now())/1000));
  if(!account?.id||!Number.isFinite(ttl)||ttl<1)throw expired();
  const token=random();await redis(['SET',memoryKey(token),JSON.stringify({account,expiresAt}),'EX',String(ttl)]);return {account,token};
 }
 return {info,session:async(req,required=true)=>(await info(req,required))?.account??null,revoke,login,handoff,resume};
}
