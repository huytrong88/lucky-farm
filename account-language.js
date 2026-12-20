// Client-side account UI preferences. Independent of all farm save journals.
import {LANGUAGE_KEY} from './farm-i18n.js';
export const ACCOUNT_LANGUAGE_PREFIX='lucky-farm:ui-language:account:';
export const LEGACY_LANGUAGE_OWNER='lucky-farm:ui-language:legacy-owner-v1';
export const REMEMBERED_ACCOUNT='lucky-farm-v6-last-account';
export const DEFAULT_ACCOUNT_LANGUAGE='en';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
const validLang=v=>v==='en'||v==='vi';
const get=(storage,key)=>{try{return storage?.getItem(key)??null}catch{return null}};
const parse=raw=>{try{return JSON.parse(raw)}catch{return null}};
const put=(storage,key,value)=>{try{if(!storage)return false;storage.setItem(key,JSON.stringify(value));return true}catch{return false}};
export const accountLanguageKey=id=>ACCOUNT_LANGUAGE_PREFIX+id;

// V6.0.84 stored one device preference. Its ownership can be inferred ONLY
// for the account already remembered at upgrade time. Freeze that association
// before any later login/registration can change it.
function legacyOwner(storage){
 const old=parse(get(storage,LEGACY_LANGUAGE_OWNER));
 if(old&&(old.id===null||validId(old.id))&&validLang(old.language))return old;
 const account=parse(get(storage,REMEMBERED_ACCOUNT)),value=get(storage,LANGUAGE_KEY);
 const owner={id:validId(account?.id)?account.id:null,language:validLang(value)?value:'vi'};
 put(storage,LEGACY_LANGUAGE_OWNER,owner);
 return owner;
}
export function createAccountLanguage({storage,request,render,canSync,onStatus=()=>{},now=()=>Date.now()}){
 const legacy=legacyOwner(storage);
 let active=null;
 function display(ctx){if(active===ctx){render(ctx.record.language);onStatus({pending:ctx.record.pending,localSaved:ctx.localSaved,synced:ctx.remoteKnown&&!ctx.record.pending})}}
 function save(ctx,record){ctx.record=record;ctx.localSaved=put(storage,accountLanguageKey(ctx.id),record);display(ctx)}
 function select(id){
  if(!validId(id)){active=null;return}
  if(active?.id===id)return;
  const saved=parse(get(storage,accountLanguageKey(id)));
  const record=validLang(saved?.language)&&typeof saved?.pending==='boolean'?{language:saved.language,pending:saved.pending}:{language:legacy.id===id?legacy.language:DEFAULT_ACCOUNT_LANGUAGE,pending:false};
  active={id,record,flight:null,retryAt:0,nextReadAt:0,localSaved:!!saved,remoteKnown:false};display(active);
 }
 function choose(language){
  if(!active||!validLang(language))return false; // guest handler owns its own key
  const ctx=active;
  save(ctx,{language,pending:true});ctx.retryAt=0;
  void sync();
  return true;
 }
 function checked(ctx,result){
  return active===ctx&&canSync(ctx.id)&&result?.accountId===ctx.id&&(result.language===null||validLang(result.language));
 }
 function sync(force=false){
  const ctx=active;
  if(!ctx||!canSync(ctx.id))return Promise.resolve(false);
  if(ctx.flight)return ctx.flight;
  if(!force&&(now()<ctx.retryAt||(!ctx.record.pending&&now()<ctx.nextReadAt)))return Promise.resolve(false);
  // Serialize writes for this account; a later tap always supersedes an older
  // in-flight response. A response from a different identity is ignored.
  const run=async()=>{
   try{
    while(active===ctx&&canSync(ctx.id)){
     const local=ctx.record;
     if(local.pending){
      const result=await request('language','PUT',{accountId:ctx.id,language:local.language});
      if(!checked(ctx,result)||result.language!==local.language)throw Error('Invalid language response');
      if(ctx.record!==local)continue;
      ctx.remoteKnown=true;save(ctx,{language:result.language,pending:false});
     }else{
      let result=await request('language','GET');
      if(!checked(ctx,result))throw Error('Invalid language response');
      if(ctx.record!==local)continue;
      if(result.language===null){
       result=await request('language','PUT',{accountId:ctx.id,language:local.language,initialize:true});
       if(!checked(ctx,result)||!validLang(result.language))throw Error('Invalid language response');
       if(ctx.record!==local)continue;
      }
      ctx.remoteKnown=true;save(ctx,{language:result.language,pending:false});
     }
     ctx.nextReadAt=now()+30000;ctx.retryAt=0;return true;
    }
    return false;
   }catch{
    // Offline/authentication failures leave the exact account's pending
    // choice in place. Never overwrite it with stale server/default data.
    ctx.retryAt=now()+5000;return false;
   }finally{ctx.flight=null}
  };
  ctx.flight=Promise.resolve().then(run);
  return ctx.flight;
 }
 return {select,choose,sync,hasPending:()=>!!active?.record.pending};
}
