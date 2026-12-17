import test from 'node:test';
import assert from 'node:assert/strict';
import {RAIN_WINDOW,RAIN_DURATION,VN_OFFSET,rainSlot,rainStartForSlot,scheduledRain,isRainActive,rainClaimed,claimRainEvent,advanceCropWithRain} from '../weather-rules.js';
const day=Date.UTC(2026,11,17)-VN_OFFSET,slot=rainSlot(day),start=rainStartForSlot(slot),H=3600000;
const crop=(overrides={})=>({type:0,at:start-H,last:start-H,growth:0,dryAt:start-H,pestAt:null,pest:false,fed:false,...overrides});
test('four deterministic random rain windows per Vietnam day',()=>{
 const offsets=new Set();
 for(let d=0;d<40;d++)for(let i=0;i<4;i++){
   const s=slot+4*d+i,lo=s*RAIN_WINDOW-VN_OFFSET,r=rainStartForSlot(s);
   assert.ok(r>=lo&&r+RAIN_DURATION<=lo+RAIN_WINDOW);assert.equal(rainStartForSlot(s),r);
   offsets.add(r-lo);
   assert.equal(scheduledRain(r),r);assert.equal(isRainActive(r),true);
   assert.equal(isRainActive(r+RAIN_DURATION-1),true);
   assert.equal(scheduledRain(r+RAIN_DURATION),rainStartForSlot(s+1));
 }
 assert.ok(offsets.size>150);
});
test('only dry growing plants watered, without consuming inventory',()=>{
 const p=crop(),wet=crop({dryAt:start+H}),mature=crop({growth:4*H}),stored=crop();
 const d=4*H;
 assert.equal(advanceCropWithRain(p,start,d,start-H).watered,1);
 assert.equal(p.growth,H/2);assert.equal(p.dryAt,start+d);
 assert.equal(advanceCropWithRain(wet,start,d,start-H).watered,0);assert.equal(wet.dryAt,start+H);
 assert.equal(advanceCropWithRain(mature,start,d,start-H).watered,0);
 assert.equal(advanceCropWithRain(stored,start,d,start-H,false).watered,0);assert.equal(stored.dryAt,start-H);
 assert.equal(advanceCropWithRain(p,start+1000,d,start-H).watered,0);assert.equal(p.growth,H/2+1000);
});
test('offline rain at actual time, same growth as online, no replay before migration',()=>{
 const d=6*H,p=crop({pest:true,pestAt:start-2*H}),online=structuredClone(p),end=start+20*H;
 const since=start-H;
 advanceCropWithRain(p,end,d,since);
 for(let t=online.last;t<=end;t+=60000)advanceCropWithRain(online,t,d,since);
 // Both simulations integrate exact rain + growth transitions.
 assert.equal(p.growth,online.growth);assert.equal(p.dryAt,online.dryAt);assert.equal(p.last,online.last);
 const old=crop();assert.equal(advanceCropWithRain(old,start+RAIN_DURATION,d,start+RAIN_DURATION).watered,0);
 assert.equal(old.dryAt,start-H);
});
test('a crop becoming thirsty mid-rain receives water, not before',()=>{
 const p=crop({dryAt:start+10000,last:start-1000,at:start-1000});
 assert.equal(advanceCropWithRain(p,start+9000,H,start-1000).watered,0);
 assert.equal(advanceCropWithRain(p,start+10000,H,start-1000).watered,1);
 assert.equal(p.dryAt,start+10000+H);
});
test('existing fertilizer, pest, growth and timestamps remain intact',()=>{
 const p=crop({pest:true,pestAt:start-2*H,fed:true,custom:'keep'});
 const at=p.at;
 advanceCropWithRain(p,start+H,10*H,start-H);
 assert.equal(p.pest,true);assert.equal(p.fed,true);assert.equal(p.at,at);assert.equal(p.custom,'keep');
 assert.equal(p.growth,H*.5*1.5*.25+H*1.5*.25);
});
test('long offline history bounded by crop maturity',()=>{
 const p=crop({last:start-365*24*H,at:start-365*24*H,dryAt:start-365*24*H});
 advanceCropWithRain(p,start,2*H,p.at);
 assert.equal(p.growth,2*H);assert.equal(p.last,start);
});

test('bucket reward claimed once per rain; legacy claims and totals remain',()=>{
 const e={next:start,claimed:start,total:20};
 assert.equal(claimRainEvent(e,start),false);assert.equal(e.total,20);
 const r2=rainStartForSlot(slot+1),r3=rainStartForSlot(slot+2);
 assert.equal(claimRainEvent(e,r2),true);assert.equal(e.total,21);
 assert.equal(claimRainEvent(e,r3),true);assert.equal(e.total,22);
 for(const t of [start,r2,r3]){assert.equal(rainClaimed(e,t),true);assert.equal(claimRainEvent(e,t),false)}
 assert.equal(claimRainEvent(e,r3+RAIN_DURATION),false);assert.equal(e.total,22);
});
