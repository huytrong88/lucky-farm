// Relationships are stored independently of game state, in account-scoped
// Redis hashes. Lua keeps invitations/removals atomic on both sides.
import {giftTarget} from '../gift-rules.js';
import {giftLevel,lookupGiftRecipient} from './gifts-core.js';
import {FRIEND_PAGE_SIZE,MAX_FRIENDS,projectFarm} from '../friend-view-rules.js';
const error=(status,message)=>Object.assign(new Error(message),{status});
const idValid=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
export const friendsKey=id=>'luckyfarm:v6:friends-v1:'+id;
const stateKey=id=>'luckyfarm:v6:state:'+id;
const piNameKey=id=>'luckyfarm:v6:gift-pi-id:'+id;
const check=(u,body)=>{if(!idValid(u?.id)||body?.accountId!==u.id)throw error(409,'Tài khoản đã thay đổi')};
const checkTarget=(u,id)=>{if(!idValid(id)||id===u.id)throw error(400,'Bạn bè không hợp lệ')};
export const FRIEND_MUTATION=`
local a=redis.call('HGET',KEYS[1],ARGV[1])
local b=redis.call('HGET',KEYS[2],ARGV[2])
local av=a and cjson.decode(a) or nil
local bv=b and cjson.decode(b) or nil
local op=ARGV[3]
if op=='invite' then
 if av and bv then
  if av.status=='accepted' and bv.status=='accepted' then return 'accepted' end
  if av.status=='outgoing' and bv.status=='incoming' then return 'outgoing' end
  if av.status=='incoming' and bv.status=='outgoing' then return 'incoming' end
 end
 if av or bv then return 'inconsistent' end
 if redis.call('HLEN',KEYS[1])>=tonumber(ARGV[6]) or redis.call('HLEN',KEYS[2])>=tonumber(ARGV[6]) then return 'full' end
 redis.call('HSET',KEYS[1],ARGV[1],ARGV[4]); redis.call('HSET',KEYS[2],ARGV[2],ARGV[5]); return 'outgoing'
elseif op=='accept' then
 if av and bv and av.status=='accepted' and bv.status=='accepted' then return 'accepted' end
 if not av or not bv or av.status~='incoming' or bv.status~='outgoing' then return 'missing' end
 av.status='accepted';bv.status='accepted'
 redis.call('HSET',KEYS[1],ARGV[1],cjson.encode(av));redis.call('HSET',KEYS[2],ARGV[2],cjson.encode(bv));return 'accepted'
elseif op=='remove' then
 redis.call('HDEL',KEYS[1],ARGV[1]);redis.call('HDEL',KEYS[2],ARGV[2]);return 'removed'
end
return 'invalid'
`;
export const FRIEND_VISIT=`
local a=redis.call('HGET',KEYS[1],ARGV[1])
local b=redis.call('HGET',KEYS[2],ARGV[2])
if not a or not b or cjson.decode(a).status~='accepted' or cjson.decode(b).status~='accepted' then return 'denied' end
local farm=redis.call('GET',KEYS[3]);if not farm then return 'missing' end
return {a,farm}
`;
const record=(id,name,level,status)=>({id,name,level,status});
const parseRecord=raw=>{try{const a=JSON.parse(raw);return idValid(a.id)&&giftTarget(a.name)&&['accepted','incoming','outgoing'].includes(a.status)?a:null}catch{return null}};
function getLevel(raw,fallback=null){try{const s=JSON.parse(raw)?.state;return s?giftLevel(s):fallback}catch{return fallback}}
export async function searchFriend(redis,u,body){
 check(u,body);
 const target=giftTarget(body?.recipient);
 if(!target)throw error(400,'Tên tài khoản không hợp lệ');
 if(target.name===u.name)throw error(400,'Không thể tự kết bạn');
 const r=await lookupGiftRecipient(redis,u,body);
 const old=parseRecord(await redis(['HGET',friendsKey(u.id),r.recipientId]));
 return {id:r.recipientId,name:r.name,level:r.level,status:old?.status||'none'};
}
export async function listFriends(redis,u,body){
 check(u,body);const desired=body.page??0;
 if(!Number.isSafeInteger(desired)||desired<0||desired>100)throw error(400,'Trang danh sách không hợp lệ');
 const raws=await redis(['HVALS',friendsKey(u.id)]);
 const entries=(raws||[]).map(parseRecord).filter(Boolean).filter(a=>a.id!==u.id);
 const priority={incoming:0,accepted:1,outgoing:2};
 entries.sort((a,b)=>priority[a.status]-priority[b.status]||a.name.localeCompare(b.name));
 const total=entries.length,pages=Math.max(1,Math.ceil(total/FRIEND_PAGE_SIZE)),page=Math.min(desired,pages-1),items=entries.slice(page*FRIEND_PAGE_SIZE,(page+1)*FRIEND_PAGE_SIZE);
 // Read only a page of saves, and only disclose the current level, never state.
 if(items.length){
  try{const states=await redis(['MGET',...items.map(a=>stateKey(a.id))]);for(let i=0;i<items.length;i++){const l=getLevel(states[i]);items[i].level=l;items[i].levelCurrent=l!==null}}catch{for(const a of items)a.levelCurrent=false}
 }
 const pi=items.filter(a=>giftTarget(a.name)?.provider==='pi');
 if(pi.length)try{const names=await redis(['MGET',...pi.map(a=>piNameKey(a.id))]);pi.forEach((a,i)=>{if(giftTarget(names[i])?.provider==='pi')a.name=names[i]})}catch{}
 return {accountId:u.id,items,total,pages,page,incoming:entries.filter(a=>a.status==='incoming').length,accepted:entries.filter(a=>a.status==='accepted').length};
}
export async function mutateFriend(redis,u,body,op){
 check(u,body);const id=body?.friendId;checkTarget(u,id);
 let a='',b='';
 if(op==='invite'){
  const r=await searchFriend(redis,u,body);if(r.id!==id)throw error(409,'Tên tài khoản đã thay đổi, hãy tìm lại');
  const own=getLevel(await redis(['GET',stateKey(u.id)]));
  if(own===null)throw error(409,'Hãy đồng bộ nông trại của bạn trước khi kết bạn');
  if(!giftTarget(u.name))throw error(400,'Tên tài khoản không hỗ trợ kết bạn');
  a=JSON.stringify(record(id,r.name,r.level,'outgoing'));b=JSON.stringify(record(u.id,u.name,own,'incoming'));
 }
 const outcome=await redis(['EVAL',FRIEND_MUTATION,'2',friendsKey(u.id),friendsKey(id),id,u.id,op,a,b,String(MAX_FRIENDS)]);
 if(outcome==='full')throw error(409,'Danh sách bạn bè/lời mời đã đạt giới hạn '+MAX_FRIENDS);
 if(outcome==='missing')throw error(409,'Lời mời không còn tồn tại');
 if(outcome==='inconsistent')throw error(409,'Quan hệ đã thay đổi; hãy xóa lời mời và thử lại');
 if(!['incoming','outgoing','accepted','removed'].includes(outcome))throw error(400,'Thao tác không hợp lệ');
 return {status:outcome,friendId:id};
}
export async function visitFriend(redis,u,body,now=Date.now()){
 check(u,body);const id=body?.friendId;checkTarget(u,id);
 const out=await redis(['EVAL',FRIEND_VISIT,'3',friendsKey(u.id),friendsKey(id),stateKey(id),id,u.id]);
 if(out==='denied')throw error(403,'Chỉ có thể thăm nông trại của bạn bè đã chấp nhận');
 if(out==='missing')throw error(404,'Bạn bè chưa đồng bộ nông trại');
 if(!Array.isArray(out)||out.length!==2)throw error(500,'Không đọc được nông trại');
 const friend=parseRecord(out[0]),saved=JSON.parse(out[1]);
 if(!friend||friend.id!==id||!saved?.state)throw error(404,'Bạn bè chưa đồng bộ nông trại');
 let name=friend.name;if(giftTarget(name)?.provider==='pi'){try{const latest=await redis(['GET',piNameKey(id)]);if(giftTarget(latest)?.provider==='pi')name=latest}catch{}}
 return {friendId:id,name,level:giftLevel(saved.state),farm:projectFarm(saved.state,now)};
}
