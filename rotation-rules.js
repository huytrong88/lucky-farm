export const TAU=2*Math.PI;
export function nextQuarterTurn(angle){const n=Number.isFinite(angle)?angle:0;const a=((n+Math.PI/2)%TAU+TAU)%TAU;return Math.abs(a-TAU)<1e-10||Math.abs(a)<1e-10?0:a}
export function canRotateItem({road=false,liveAnimal=false,legacyPond=false,animated=false}={}){return !road&&!liveAnimal&&!legacyPond&&!animated}
export function rotateWithValidation({getAngle,setAngle,getPosition,getCenter,move,snap,validate}){
  const oldAngle=getAngle(),old=getPosition(),center=getCenter();
  const rollback=()=>{setAngle(oldAngle);move(old.x,old.z)};
  try{
    const angle=nextQuarterTurn(oldAngle);setAngle(angle);
    const rotated=getCenter(),[x,z]=snap(old.x+center.x-rotated.x,old.z+center.z-rotated.z);
    move(x,z);const error=validate();
    if(error){rollback();return {ok:false,error}}
    return {ok:true,angle}
  }catch(e){rollback();throw e}
}
