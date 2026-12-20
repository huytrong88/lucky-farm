// Independent UI preference: never read/write the farm snapshot or gift ledger
// except to recognize a legacy Pi account when it first signs in after upgrade.
const prefix='luckyfarm:v6:';
export const DEFAULT_ACCOUNT_LANGUAGE='en';
export const isLanguage=value=>value==='en'||value==='vi';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export const languageKey=id=>prefix+'ui-language:'+id;
const error=(status,message)=>Object.assign(Error(message),{status});
const requireAccount=account=>{if(!validId(account?.id))throw error(401,'Phiên đăng nhập đã hết hạn');return account.id};

// A Pi sign-in doubles as account creation. Before indexing that identity,
// initialize only accounts with neither an existing save nor a known Pi index.
// NX preserves any explicit preference even under repeated/concurrent login.
export const INIT_NEW_PI_LANGUAGE="if redis.call('EXISTS',KEYS[2],KEYS[3])==0 then return redis.call('SET',KEYS[1],ARGV[1],'NX') end return false";
export async function initializeNewLanguage(redis,account,registration=false){
 const id=requireAccount(account);
 if(registration&&account.provider==='password'){
  await redis(['SET',languageKey(id),DEFAULT_ACCOUNT_LANGUAGE,'NX']);
 }else if(account.provider==='pi'){
  await redis(['EVAL',INIT_NEW_PI_LANGUAGE,'3',languageKey(id),prefix+'state:'+id,prefix+'gift-pi-id:'+id,DEFAULT_ACCOUNT_LANGUAGE]);
 }
}
export async function getAccountLanguage(redis,account){
 const id=requireAccount(account),raw=await redis(['GET',languageKey(id)]);
 return {accountId:id,language:isLanguage(raw)?raw:null};
}
export async function putAccountLanguage(redis,account,body){
 const id=requireAccount(account);
 if(body?.accountId!==id)throw error(409,'Tài khoản đã thay đổi');
 if(!isLanguage(body.language)||(body.initialize!==undefined&&typeof body.initialize!=='boolean'))throw error(400,'Ngôn ngữ không hợp lệ');
 if(body.initialize){
  // A legacy-device migration must never overwrite a choice already saved on
  // another device (including a new account's default English).
  await redis(['SET',languageKey(id),body.language,'NX']);
  return getAccountLanguage(redis,account);
 }
 if(await redis(['SET',languageKey(id),body.language])!=='OK')throw error(503,'Không lưu được ngôn ngữ');
 return {accountId:id,language:body.language};
}
