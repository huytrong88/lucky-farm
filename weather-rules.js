// One deterministic pseudo-random rain in each six-hour Vietnam-time block.
// No page reload, device change or account switch can reroll the schedule.
export const RAIN_WINDOW=6*3600000, RAIN_DURATION=30000, VN_OFFSET=7*3600000;
export const rainSlot=now=>Math.floor((now+VN_OFFSET)/RAIN_WINDOW);
export function rainStartForSlot(slot){
  let x=(slot^0x9e3779b9)>>>0;
  x=Math.imul(x^(x>>>16),0x7feb352d)>>>0;
  x=Math.imul(x^(x>>>15),0x846ca68b)>>>0;
  x=(x^(x>>>16))>>>0;
  return slot*RAIN_WINDOW-VN_OFFSET+Math.floor(x/4294967296*(RAIN_WINDOW-RAIN_DURATION+1));
}
export function scheduledRain(now){
  const slot=rainSlot(now),start=rainStartForSlot(slot);
  return now<start+RAIN_DURATION?start:rainStartForSlot(slot+1);
}
export const isRainActive=now=>{const at=scheduledRain(now);return now>=at&&now<at+RAIN_DURATION};
export const rainClaimed=(events,start)=>events.claimed===start||(events.rainClaims||[]).includes(start);
export function claimRainEvent(events,now){
  const start=scheduledRain(now);
  if(!isRainActive(now)||rainClaimed(events,start))return false;
  events.rainClaims=[...new Set([...(events.rainClaims||[]),events.claimed,start].filter(Number.isFinite))].slice(-32);
  events.claimed=start;events.next=start;events.total=(events.total||0)+1;
  return true;
}

// Same crop growth rates as before. Split the elapsed time at dry/pest transitions.
function advance(p,end,d){
  let t=p.last;
  if(p.growth<d){
    if(p.pestAt!==null&&Number.isFinite(p.pestAt)&&p.pestAt<=t)p.pest=true;
    for(const stop of [p.dryAt,p.pestAt,end].filter(x=>x>t&&x<=end).sort((a,b)=>a-b)){
      const rate=(t>=p.dryAt?.5:1)*(p.fed?1.5:1)*(p.pest?.25:1);
      p.growth=Math.min(d,p.growth+(stop-t)*rate);t=stop;
      if(stop===p.pestAt&&p.growth<d)p.pest=true;
    }
  }
  p.last=end;
}
// Apply rain only if a live, non-mature crop is actually thirsty at that time.
// Offline growth replays rain after the feature was first enabled, not before.
export function advanceCropWithRain(p,now,d,since,allowRain=true,random=Math.random){
  if(p.growth===undefined){p.growth=0;p.last=p.at;p.dryAt=p.at+d*.5;p.pestAt=random()<.25?p.at+d*.35:null;p.pest=false;p.fed=false}
  const end=Math.max(p.last,now);let watered=0;
  if(allowRain&&Number.isFinite(since)&&p.growth<d&&p.dryAt<=end&&since<=end){
    const from=Math.max(since,p.last,p.dryAt);
    // An extremely old crop will mature at the original minimum growth rate
    // within 8 durations. Avoid walking arbitrary years of calendar slots.
    const horizon=Math.min(end,p.last+Math.max(0,d-p.growth)*8+RAIN_DURATION);
    for(let slot=rainSlot(from);slot<=rainSlot(horizon)&&p.growth<d;slot++){
      const start=rainStartForSlot(slot);let at=Math.max(start,from,p.last,p.dryAt);
      while(at<start+RAIN_DURATION&&at<=end&&p.growth<d&&d>0){
        advance(p,at,d);
        if(p.growth>=d||p.dryAt>at)break;
        p.dryAt=at+d;watered++;
        at=p.dryAt;
      }
    }
  }
  advance(p,end,d);
  return {fraction:p.growth/d,watered};
}
