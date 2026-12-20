import {createHash,randomBytes} from 'node:crypto';
const P='luckyfarm:v6:',sha=value=>createHash('sha256').update(value).digest('hex');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
const error=(status,message)=>Object.assign(Error(message),{status});
export const LINK_TTL=600;
const claimKey=id=>P+'pi-identity-v1:'+id,reverseKey=id=>P+'pi-linked-web-v1:'+id;
const codeKey=code=>P+'pi-pair-code-v1:'+sha(code);
const codeValid=code=>typeof code==='string'&&/^[a-f0-9]{64}$/.test(code);
// Existing Pi sign-in keeps its historical hash. Claim before indexing to
// serialize with pairing, including simultaneous first sign-ins.
export const CLAIM_PI="local v=redis.call('GET',KEYS[1]); if v then return v end; redis.call('SET',KEYS[1],ARGV[1]); return ARGV[1]";
export const PAIR_PI=`
local code=redis.call('GET',KEYS[1])
if not code or code~=ARGV[1] then return 'expired' end
-- A Pi identity ever claimed, indexed, saved, or linked cannot be merged.
if redis.call('EXISTS',KEYS[2],KEYS[3],KEYS[4],KEYS[5],KEYS[6],KEYS[7],KEYS[8])>0 then return 'pi_exists' end
if redis.call('EXISTS',KEYS[9],KEYS[10])>0 then return 'web_linked' end
if redis.call('EXISTS',KEYS[11])~=1 then return 'web_missing' end
redis.call('MSET',KEYS[2],ARGV[1],KEYS[9],ARGV[2])
redis.call('DEL',KEYS[1])
return ARGV[1]
`;
export async function createPairCode(redis,account){
 if(account?.provider!=='password'||!validId(account.id))throw error(403,'Chỉ tài khoản Web mới có thể tạo mã liên kết');
 if(!await redis(['EXISTS',P+'state:'+account.id]))throw error(409,'Hãy đồng bộ nông trại trước khi liên kết');
 if(await redis(['EXISTS',reverseKey(account.id)]))throw error(409,'Tài khoản Web đã liên kết Pi');
 const code=randomBytes(32).toString('hex');
 if(await redis(['SET',codeKey(code),account.id,'EX',String(LINK_TTL),'NX'])!=='OK')throw error(503,'Không tạo được mã liên kết');
 return {code,expiresIn:LINK_TTL};
}
// 'uid' and 'username' must come only from verified Pi Platform /me.
export async function resolvePiIdentity(redis,verified,pairCode){
 const piId=sha('pi:'+verified.uid);
 if(pairCode===undefined||pairCode===null||pairCode===''){
  const id=await redis(['EVAL',CLAIM_PI,'1',claimKey(piId),piId]);
  if(!validId(id))throw error(500,'Liên kết tài khoản không hợp lệ');
  return {id,provider:'pi',name:('@'+verified.username).slice(0,120)};
 }
 if(!codeValid(pairCode))throw error(400,'Mã liên kết không hợp lệ');
 const webId=await redis(['GET',codeKey(pairCode)]);
 if(!validId(webId)||webId===piId)throw error(409,'Mã liên kết hết hạn hoặc đã sử dụng');
 const name=('@'+verified.username).slice(0,120);
 const outcome=await redis(['EVAL',PAIR_PI,'11',codeKey(pairCode),claimKey(piId),P+'state:'+piId,P+'gift-pi-id:'+piId,P+'gift-net:'+piId,P+'friends-v1:'+piId,P+'ui-language:'+piId,P+'gift-pi-name:'+sha(name.toLowerCase()),reverseKey(webId),P+'gift-pi-id:'+webId,P+'state:'+webId,webId,piId]);
 if(outcome==='pi_exists')throw error(409,'Tài khoản Pi đã có dữ liệu hoặc đã đăng nhập trước đó. Không gộp hai nông trại.');
 if(outcome==='web_linked')throw error(409,'Tài khoản Web đã liên kết Pi');
 if(outcome==='web_missing')throw error(409,'Không tìm thấy nông trại Web đã đồng bộ');
 if(outcome!==webId)throw error(409,'Mã liên kết hết hạn hoặc đã sử dụng');
 return {id:webId,provider:'pi',name};
}
