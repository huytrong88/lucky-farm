// Mode changes the sign-in surface, not player identity or save keys.
export function isPiMode({userAgent='',hostname='',pathname='',explicit=false}={}){
 return explicit===true||/PiBrowser/i.test(String(userAgent))||/\.pinet\.com$/i.test(String(hostname))||/^\/pi(?:\/|\.html)?$/.test(String(pathname));
}
export function requestPiMode(req){
 const h=req.headers||{};let referer;
 try{referer=new URL(h.referer)}catch{}
 return isPiMode({userAgent:h['user-agent'],hostname:String(h.host||'').split(':')[0],pathname:referer?.pathname,explicit:h['x-lucky-mode']==='pi'})||isPiMode({hostname:referer?.hostname});
}
export function modeAcceptsAccount(account,piOnly){return !!account?.id&&(!piOnly||account.provider==='pi')}
