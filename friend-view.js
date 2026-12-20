// Read-only display. This module receives only the visual snapshot and cloned
// models. It has no storage, account, game-state or save API access.
export function showFriendFarm(snapshot,{THREE,cache,cropStages,onClose}){
 const data=snapshot?.farm;
 if(data?.version!==1||!Array.isArray(data.land)||!Array.isArray(data.plots)||!Array.isArray(data.objects))throw Error('Dữ liệu nông trại không hợp lệ');
 const panel=document.createElement('section');panel.className='friendVisit';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Thăm nông trại');panel.tabIndex=-1;
 panel.style.cssText='position:fixed;inset:0;z-index:1000;background:#c8e8f4;display:flex;flex-direction:column;color:#294b34;overflow:hidden';
 const header=document.createElement('header');header.style.cssText='display:flex;align-items:center;gap:8px;background:#fffdf0;padding:calc(8px + env(safe-area-inset-top)) 10px 8px;box-shadow:0 2px 8px #36542b33;z-index:1';
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='border:1px solid #9aba78;background:#e4f0c8;border-radius:9px;padding:8px 12px;font-size:14px;font-weight:700;color:#31541c';b.onclick=fn;return b};
 const title=document.createElement('div');title.style.cssText='min-width:0;flex:1;display:grid;gap:2px';const name=document.createElement('strong');name.textContent=snapshot.name+' · Lv.'+snapshot.level;name.setAttribute('data-i18n-ignore','');name.style.cssText='overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px';const note=document.createElement('small');note.textContent='Tham quan · Chỉ xem';title.append(name,note);
 const back=button('‹ Trở về',()=>close());header.append(back,title);
 const stage=document.createElement('div');stage.style.cssText='flex:1;min-height:0;position:relative;overflow:hidden';panel.append(header,stage);
 const toolbar=document.createElement('div');toolbar.style.cssText='display:flex;gap:8px;align-items:center;justify-content:center;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#fffdf0';
 const info=document.createElement('div');info.style.cssText='position:absolute;bottom:10px;left:50%;transform:translateX(-50%);max-width:92%;border:1px solid #b0c78b;border-radius:10px;background:#fffdf0e8;padding:7px 10px;font-size:12px;text-align:center;pointer-events:none';
 info.textContent=data.truncated?'Một số vật phẩm không thể hiển thị · Vuốt để khám phá':'Vuốt để di chuyển · Chụm hai ngón để zoom';panel.append(toolbar);
 const previousFocus=document.activeElement,background=[...document.body.children].map(node=>[node,node.inert]);
 document.body.append(panel);for(const [node] of background)node.inert=true;
 let renderer,resizeObserver,closed=false;
 const disposable=new Set(),scene=new THREE.Scene(),roots=[];
 const material=c=>{const m=new THREE.MeshStandardMaterial({color:c,roughness:.9});disposable.add(m);return m};
 const soilMaterial=material(0x98683c),tilledMaterial=material(0x80532e),grassMaterial=material(0x85c669),stemMaterial=material(0x4b9341),leafMaterial=material(0x75b94a),buildingMaterial=material(0xb8a47a);
 const boxGeom=(w,h,d)=>{const g=new THREE.BoxGeometry(w,h,d);disposable.add(g);return g};
 const landGeom=boxGeom(3.002,.08,3.002),soilGeom=boxGeom(2.7,.12,2.7),furrowGeom=boxGeom(.26,.055,2.42),fallbackBox=boxGeom(1,1,1);
 const sphere=new THREE.SphereGeometry(.5,8,6);disposable.add(sphere);
 function dispose(){
  if(closed)return;closed=true;resizeObserver?.disconnect();
  renderer?.dispose();renderer?.forceContextLoss();for(const item of disposable)item.dispose();
  panel.remove();for(const [node,wasInert] of background)node.inert=wasInert;previousFocus?.focus?.();
 }
 function close(){dispose();onClose?.()}
 try{
  scene.background=new THREE.Color('#c8e8f4');
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
  renderer.shadowMap.enabled=false;
  const canvas=renderer.domElement;canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';stage.append(canvas,info);
  scene.add(new THREE.HemisphereLight(0xffffff,0x7c9b67,2.25));const sun=new THREE.DirectionalLight(0xfff0c5,3);sun.position.set(-18,35,22);scene.add(sun);
  const bounds=new THREE.Box3(),matrix=new THREE.Matrix4();
  function extent(x,z,r=1.5){bounds.expandByPoint(new THREE.Vector3(x-r,0,z-r));bounds.expandByPoint(new THREE.Vector3(x+r,0,z+r))}
  if(data.land.length){const land=new THREE.InstancedMesh(landGeom,grassMaterial,data.land.length);data.land.forEach(([x,z],i)=>{const cx=x*3+1.5,cz=z*3+1.5;matrix.makeTranslation(cx,-.16,cz);land.setMatrixAt(i,matrix);extent(cx,cz)});land.instanceMatrix.needsUpdate=true;scene.add(land)}
  function root(x,z,angle,label,progress){const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=angle||0;group.userData.visitInfo={name:label,progress};scene.add(group);roots.push(group);return group}
  for(const p of data.plots){
   extent(p.x,p.z);const group=root(p.x,p.z,p.angle,p.crop?.name||'Ô ruộng',p.crop?.progress);
   const soil=new THREE.Mesh(soilGeom,p.tilled?tilledMaterial:soilMaterial);soil.position.y=-.02;group.add(soil);
   if(p.tilled&&!p.crop)for(let i=0;i<5;i++){const ridge=new THREE.Mesh(furrowGeom,soilMaterial);ridge.position.set(-.96+i*.48,.08,0);group.add(ridge)}
   if(!p.crop)continue;
   const templates=cropStages(p.crop.type)||[],progress=p.crop.progress,idx=Math.min(templates.length-1,Math.floor(progress*templates.length));
   for(const x of [-.62,.62])for(const z of [-.62,.62]){
    let plant;
    if(templates[idx])plant=templates[idx].clone(true);
    else{plant=new THREE.Group();const h=.2+.9*progress,stem=new THREE.Mesh(fallbackBox,stemMaterial);stem.scale.set(.09,h,.09);stem.position.y=h/2;plant.add(stem);const leaf=new THREE.Mesh(sphere,leafMaterial);leaf.scale.set(.55,.6,.55);leaf.position.y=h;plant.add(leaf)}
    plant.position.set(x,0,z);group.add(plant);
   }
  }
  function modelFor(o){
   const src=cache.get(o.model)?.scene;
   if(!src){const placeholder=new THREE.Mesh(fallbackBox,o.kind==='animal'?leafMaterial:buildingMaterial);placeholder.scale.set(o.width,.5+o.width*.3,o.width);placeholder.position.y=placeholder.scale.y/2;return placeholder}
   const model=src.clone(true);
   if(o.kind==='tree'){
    const state=o.tree===4?(o.progress>=1?3:o.mature?2:Math.min(2,Math.floor(o.progress*4))):Number(o.progress>=1);
    const fruit=['PaintOrange','FruitLemon','FruitPeach','FruitCherry'][o.tree];
    model.traverse(n=>{if(o.tree===4&&n.userData.appleStage!==undefined)n.visible=n.userData.appleStage===state;if(o.tree!==4&&n.isMesh&&n.material?.name===fruit)n.visible=state===1});
   }
   if(o.kind==='road'){model.scale.setScalar(1.5);model.position.y=-.12;return model}
   model.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(model),size=b.getSize(new THREE.Vector3());model.scale.multiplyScalar(o.width/Math.max(size.x,size.z,.01));model.updateMatrixWorld(true);
   const nb=new THREE.Box3().setFromObject(model),center=nb.getCenter(new THREE.Vector3());model.position.sub(new THREE.Vector3(center.x,nb.min.y,center.z));return model;
  }
  for(const o of data.objects){extent(o.x,o.z,o.width/2);const group=root(o.x,o.z,o.angle,o.name,o.progress);group.add(modelFor(o))}
  if(bounds.isEmpty())bounds.set(new THREE.Vector3(-15,0,-15),new THREE.Vector3(15,0,15));
  const origin=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),target=origin.clone(),camera=new THREE.OrthographicCamera(-20,20,20,-20,.1,20000);
  let zoom=1,span=20;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function draw(){
   if(closed)return;
   const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),aspect=w/h;
   span=Math.max(10,(size.x+size.z+8)/(2*Math.SQRT2*aspect),(size.x+size.z+8)*.29)/zoom;
   camera.left=-span*aspect;camera.right=span*aspect;camera.top=span;camera.bottom=-span;
   const dist=Math.max(60,span*3);camera.position.set(target.x+dist,dist*1.1,target.z+dist);camera.lookAt(target);camera.updateProjectionMatrix();
   renderer.setSize(w,h,false);renderer.render(scene,camera);
  }
  function setZoom(z){zoom=clamp(z,.6,5);draw()}
  toolbar.append(button('−',()=>setZoom(zoom/1.3)),button('Toàn cảnh',()=>{zoom=1;target.copy(origin);draw()}),button('+',()=>setZoom(zoom*1.3)));
  const pointers=new Map(),ray=new THREE.Raycaster(),vec=new THREE.Vector2();let travel=0;
  function pan(dx,dy){const unit=2*span/Math.max(1,stage.clientHeight);target.x=clamp(target.x+(-dx-dy)*unit*.707,bounds.min.x-12,bounds.max.x+12);target.z=clamp(target.z+(dx-dy)*unit*.707,bounds.min.z-12,bounds.max.z+12);draw()}
  function select(x,y){
   const r=canvas.getBoundingClientRect();vec.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);ray.setFromCamera(vec,camera);
   for(const hit of ray.intersectObjects(roots,true)){
    let n=hit.object,visible=true,meta;
    while(n&&n!==scene){if(!n.visible)visible=false;if(n.userData.visitInfo)meta=n.userData.visitInfo;n=n.parent}
    if(visible&&meta){info.textContent=meta.name+(Number.isFinite(meta.progress)?' · '+Math.round(meta.progress*100)+'%':'');return}
   }
   info.textContent='Vuốt để di chuyển · Chụm hai ngón để zoom';
  }
  canvas.addEventListener('pointerdown',e=>{if(!pointers.size)travel=0;else travel=100;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;const next={x:e.clientX,y:e.clientY};const dx=next.x-old.x,dy=next.y-old.y;
   if(pointers.size===2){const second=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];if(second){const a=Math.hypot(old.x-second.x,old.y-second.y),b=Math.hypot(next.x-second.x,next.y-second.y);if(a>1)setZoom(zoom*b/a)}travel=100}
   else if(pointers.size===1){travel+=Math.hypot(dx,dy);pan(dx,dy)}pointers.set(e.pointerId,next);
  });
  canvas.addEventListener('pointerup',e=>{if(pointers.size===1&&travel<6)select(e.clientX,e.clientY);pointers.delete(e.pointerId)});
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);travel=100});
  canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.001))},{passive:false});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='+'||e.key==='=')setZoom(zoom*1.3);else if(e.key==='-')setZoom(zoom/1.3);else if(e.key.startsWith('Arrow')){e.preventDefault();pan(e.key==='ArrowLeft'?45:e.key==='ArrowRight'?-45:0,e.key==='ArrowUp'?45:e.key==='ArrowDown'?-45:0)}});
  if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(draw);resizeObserver.observe(stage)}
  draw();back.focus();return {close};
 }catch(e){dispose();throw Error('Không thể dựng nông trại 3D trên thiết bị: '+e.message)}
}
