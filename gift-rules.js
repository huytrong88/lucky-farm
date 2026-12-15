export const MAX_GIFT=1000,DAILY_GIFT=5000,MAX_COINS=1e12;
export const validGiftNet=n=>Number.isSafeInteger(n)&&Math.abs(n)<MAX_COINS;
export function giftTarget(input){
  if(typeof input!=='string')return null;
  const name=input.trim();
  if(/^@[A-Za-z0-9_.-]{1,119}$/.test(name))return {provider:'pi',name};
  if(/^[a-z0-9_]{3,24}$/i.test(name))return {provider:'password',name:name.toLowerCase()};
  return null;
}
export function validGiftAmount(n){return Number.isSafeInteger(n)&&n>0&&n<=MAX_GIFT}
export function withGiftNet(state,net){
  if(state===null)return null;
  if(!state||!validGiftNet(net)||!validGiftNet(state.giftNet??0)||!Number.isSafeInteger(state.coins))throw Error('Dữ liệu xu không hợp lệ');
  const coins=state.coins+net-(state.giftNet??0);
  if(!Number.isSafeInteger(coins)||coins<0||coins>=MAX_COINS)throw Error('Số dư không đủ để đối chiếu giao dịch xu');
  if(net===0&&state.giftNet===undefined)return state;
  return {...state,coins,giftNet:net};
}
export function giftOnlyChange(a,b){
  if(!a||!b)return false;
  const {coins:ac,giftNet:ag,...ar}=a,{coins:bc,giftNet:bg,...br}=b;
  return JSON.stringify(ar)===JSON.stringify(br)&&bc-ac===(bg??0)-(ag??0);
}
export const giftIdValid=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{16,100}$/.test(id);
