import {withGiftNet} from './gift-rules.js';
export const sameState=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const validRev=n=>Number.isSafeInteger(n)&&n>=0;
export function reconcile(j,cloud,valid){
  if(!validRev(cloud.rev)||!(cloud.state===null||valid(cloud.state)))throw Error('Invalid cloud snapshot');
  if(!j)return {state:cloud.state,rev:cloud.rev,dirty:false,flight:null,conflict:false};
  if(j.flight&&(cloud.writeId===j.flight.id||sameState(cloud.state,j.flight.state)&&cloud.rev===j.flight.rev+1)){
    j={...j,rev:j.flight.rev+1,flight:null,dirty:!sameState(j.state,cloud.state),conflict:false};
  }
  if(cloud.state&&Number.isSafeInteger(cloud.giftNet)&&j.rev===cloud.rev&&!j.conflict&&j.state){
    // A flight with the same revision was not committed. Rebuild it if the ledger changed.
    if((j.state.giftNet??0)!==cloud.giftNet){
      try{j={...j,state:withGiftNet(j.state,cloud.giftNet),flight:null};}
      catch{return {...j,dirty:true,conflict:true};}
    }
  }
  if(sameState(j.state,cloud.state))return {...j,rev:cloud.rev,dirty:false,flight:null,conflict:false};
  if(j.dirty||j.conflict||j.flight){
    return {...j,conflict:j.rev!==cloud.rev||j.conflict===true,dirty:true};
  }
  if(j.rev===null)return {...j,dirty:true,conflict:true};
  return {...j,state:cloud.state,rev:cloud.rev,dirty:false,flight:null,conflict:false};
}
export function acknowledge(j,flight,rev){
  if(rev!==flight.rev+1)throw Error('Invalid acknowledgement');
  return {...j,rev,flight:null,dirty:!sameState(j.state,flight.state),conflict:false};
}
