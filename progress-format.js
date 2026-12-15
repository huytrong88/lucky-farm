// Compact remaining productive time, rounded up to the next second.
export function formatRemaining(ms){
  if(!Number.isFinite(ms))return '--:--';
  const seconds=Math.max(0,Math.ceil(ms/1000));
  const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;
  const pad=n=>String(n).padStart(2,'0');
  return (h?pad(h)+':':'')+pad(m)+':'+pad(s);
}
export function formatProgressLabel(name,fraction){const pct=Math.floor(Math.max(0,Math.min(100,Number.isFinite(fraction)?fraction*100:0)));return name+' - '+pct+'%'}
