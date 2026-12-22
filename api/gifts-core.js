import {createHash} from 'node:crypto';
import {giftTarget,validGiftAmount,validGiftNet,giftIdValid,withGiftNet,DAILY_GIFT} from '../gift-rules.js';
const hash=v=>createHash('sha256').update(v).digest('hex');
const prefix='luckyfarm:v6:';
const error=(status,message)=>Object.assign(Error(message),{status});
export const netKey=id=>prefix+'gift-net:'+id;
const stateKey=id=>prefix+'state:'+id;
const receiptKey=(id,tx)=>prefix+'gift-receipt:'+id+':'+hash(tx);
const nameKey=name=>prefix+'gift-pi-name:'+hash(name);
const reverseKey=id=>prefix+'gift-pi-id:'+id;
export async function indexGiftAccount(redis,a){if(a.provider==='pi'&&giftTarget(a.name)?.provider==='pi')await redis(['MSET',nameKey(a.name),a.id,reverseKey(a.id),a.name])}
export const GIFT_LUA=`
local raw=redis.call('GET',KEYS[5])
if raw then local r=cjson.decode(raw); if r.target==ARGV[1] and r.amount==tonumber(ARGV[2]) then return raw else return 'duplicate' end end
if KEYS[1]==KEYS[2] then return 'self' end
if ARGV[7]=='pi' and (redis.call('GET',KEYS[7])~=ARGV[8] or redis.call('GET',KEYS[8])~=ARGV[1]) then return 'recipient_changed' end
local sr=redis.call('GET',KEYS[1]); local rr=redis.call('GET',KEYS[2])
if not sr or not rr then return 'missing' end
local s=cjson.decode(sr); local r=cjson.decode(rr)
local sn=tonumber(redis.call('GET',KEYS[3]) or '0'); local rn=tonumber(redis.call('GET',KEYS[4]) or '0')
local amount=tonumber(ARGV[2]); local limit=tonumber(ARGV[6])
if not amount or amount<1 or amount>1000 or amount~=math.floor(amount) then return 'invalid' end
if s.rev~=tonumber(ARGV[3]) or sn~=tonumber(ARGV[4]) then return 'stale' end
if not s.state or not r.state or not s.state.coins or not r.state.coins then return 'missing' end
local sb=s.state.coins+sn-(s.state.giftNet or 0); local rb=r.state.coins+rn-(r.state.giftNet or 0)
if sb<amount or rb<0 or rb+amount>=1000000000000 then return 'funds' end
if math.abs(sn-amount)>=1000000000000 or math.abs(rn+amount)>=1000000000000 then return 'limit' end
local daily=tonumber(redis.call('GET',KEYS[6]) or '0')
if daily+amount>limit then return 'daily' end
local result=cjson.encode({ok=true,id=ARGV[5],target=ARGV[1],amount=amount})
redis.call('MSET',KEYS[3],string.format('%.0f',sn-amount),KEYS[4],string.format('%.0f',rn+amount),KEYS[5],result,KEYS[6],string.format('%.0f',daily+amount))
return result
`;
export const STATE_CAS=`
local raw=redis.call('GET',KEYS[1]); local rev=0
if raw then local old=cjson.decode(raw); rev=old.rev; if type(old.state)=='table' and ARGV[6]~='3' then if old.state.worldSchemaV3==true or (type(old.state.plots)=='table' and #old.state.plots>117) then return -5 end; if type(old.state.buildingIds)=='table' then for _,v in pairs(old.state.buildingIds) do if type(v)=='string' and (string.sub(v,1,5)=='city-' or string.sub(v,1,12)=='modern-villa') then return -5 end end end end; if type(old.state)=='table' and (old.state.plotSlotsV2==true or (type(old.state.plots)=='table' and #old.state.plots%9~=0)) and ARGV[5]~='2' then return -4 end; if ARGV[3]~='' and old.writeId==ARGV[3] then if old.writeHash==ARGV[4] then return rev else return -2 end end end
if rev~=tonumber(ARGV[1]) then return -1 end
local net=tonumber(redis.call('GET',KEYS[2]) or '0')
local incoming=cjson.decode(ARGV[2])
if (incoming.state.giftNet or 0)~=net then return -3 end
redis.call('SET',KEYS[1],ARGV[2]); return rev+1
`;
export async function readGiftState(redis,id){const [raw,n]=await redis(['MGET',stateKey(id),netKey(id)]);const net=Number(n??0);if(!validGiftNet(net))throw error(500,'Số dư giao dịch không hợp lệ');const record=raw?JSON.parse(raw):{rev:0,state:null};return {...record,state:withGiftNet(record.state,net),giftNet:net,accountId:id}}
async function resolveRecipient(redis,u,target){
  let to;
  if(target.provider==='password')to=hash('password:'+target.name);
  else {to=await redis(['GET',nameKey(target.name)]);if(!to||await redis(['GET',reverseKey(to)])!==target.name)throw error(404,'Không tìm thấy tài khoản Pi đã đăng ký nhận xu')}
  if(to===u.id)throw error(400,'Không thể tự tặng xu');
  return to;
}
export function giftLevel(state){
  let xp=state.xp,l=1;
  if(!Number.isSafeInteger(xp)||xp<0||xp>=1e12)throw error(409,'Dữ liệu cấp độ không hợp lệ');
  if(!state.balanceV2)return 1+Math.floor(xp/100);
  for(const need of [100,150,220,320,450,600,800,1050,1350,1700]){if(xp<need)return l;xp-=need;l++}
  let lo=0,hi=100000;
  while(lo<hi){const m=Math.floor((lo+hi+1)/2);if(2100*m+200*m*(m-1)<=xp)lo=m;else hi=m-1}
  return l+lo;
}
export async function lookupGiftRecipient(redis,u,body){
  const target=giftTarget(body?.recipient);
  if(body?.accountId!==u.id)throw error(409,'Tài khoản đã thay đổi');
  if(!target)throw error(400,'Tên tài khoản không hợp lệ');
  const to=await resolveRecipient(redis,u,target);
  const raw=await redis(['GET',stateKey(to)]),state=raw?JSON.parse(raw).state:null;
  if(!state)throw error(404,'Không tìm thấy tài khoản đã đồng bộ nông trại');
  return {name:target.name,level:giftLevel(state),recipientId:to};
}
export async function sendGift(redis,u,body,now=Date.now()){
  const {recipient,amount,id,rev,net,accountId,recipientId}=body||{};
  const target=giftTarget(recipient);
  if(accountId!==u.id)throw error(409,'Tài khoản đã thay đổi');
  if(!target||!validGiftAmount(amount)||!giftIdValid(id)||!Number.isSafeInteger(rev)||rev<0||!validGiftNet(net))throw error(400,'Thông tin tặng xu không hợp lệ (1–1000 xu)');
  const key=receiptKey(u.id,id),old=await redis(['GET',key]);
  if(old){const receipt=JSON.parse(old);if(receipt.target!==target.name||receipt.amount!==amount)throw error(409,'Mã giao dịch đã được sử dụng');return receipt}
  const to=await resolveRecipient(redis,u,target);
  if(recipientId!==to)throw error(409,'Cần xác minh lại người nhận trước khi tặng xu');
  const day=Math.floor((now+25200000)/86400000),daily=prefix+'gift-day:'+u.id+':'+day;
  const result=await redis(['EVAL',GIFT_LUA,'8',stateKey(u.id),stateKey(to),netKey(u.id),netKey(to),key,daily,nameKey(target.name),reverseKey(to),target.name,String(amount),String(rev),String(net),id,String(DAILY_GIFT),target.provider,to]);
  const messages={recipient_changed:[409,'Tên người nhận đã thay đổi. Hãy xác minh lại'],duplicate:[409,'Mã giao dịch đã được sử dụng'],self:[400,'Không thể tự tặng xu'],missing:[404,'Người nhận chưa có nông trại đã đồng bộ'],stale:[409,'Số dư đã thay đổi. Đồng bộ lại trước khi tặng'],funds:[400,'Không đủ xu hoặc số dư người nhận vượt giới hạn'],daily:[400,'Đã vượt giới hạn 5000 xu/ngày'],limit:[400,'Vượt giới hạn số dư'],invalid:[400,'Số xu không hợp lệ']};
  if(messages[result])throw error(...messages[result]);
  return JSON.parse(result);
}
