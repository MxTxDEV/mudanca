// Real 3D anatomy derived from Z-Anatomy / BodyParts3D; model CC BY-SA 4.0.
// Source and changes: see assets/anatomy/LICENSE.md. No third-party network requests.
export const ANATOMY_GROUP_MAP=Object.freeze({
 chest:'chest',lats:'back','middle back':'back','lower back':'back',traps:'back',
 shoulders:'shoulders',biceps:'biceps',triceps:'triceps',forearms:'forearms',
 abdominals:'core',quadriceps:'quads',hamstrings:'hamstrings',glutes:'glutes',calves:'calves'
});
export const groupForMesh=extras=>Object.hasOwn(ANATOMY_GROUP_MAP,extras?.group)?ANATOMY_GROUP_MAP[extras.group]:null;
const asset=new URL('./assets/anatomy/progress-muscles.glb',import.meta.url).href;
const labels={chest:'Peito',back:'Costas',shoulders:'Ombros',biceps:'Bíceps',triceps:'Tríceps',forearms:'Antebraços',core:'Abdômen',quads:'Quadríceps',hamstrings:'Posteriores da coxa',glutes:'Glúteos',calves:'Panturrilhas'};
let singleton=null, libraryPromise=null, meshPromise=null;
function loadLibrary(){
 return libraryPromise??=import('./vendor/anatomy-three.mjs').catch(e=>{libraryPromise=null;throw e;});
}
async function loadGeometry(lib){
 if(!meshPromise)meshPromise=(async()=>{
  const {THREE,GLTFLoader,mergeGeometries}=lib;
  const gltf=await new GLTFLoader().loadAsync(asset);
  const buckets=new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(obj=>{
   if(!obj.isMesh)return;
   const key=groupForMesh(obj.userData)||(obj.userData.kind==='bone'?'bone':'other');
   // Bake each node's rigid transform, merge by group to limit draw calls on mobile.
   const g=obj.geometry.clone();
   for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);
   if(!g.getAttribute('normal'))g.computeVertexNormals();
   g.applyMatrix4(obj.matrixWorld);
   const geom=g.index?g.toNonIndexed():g;
   // The upstream model mirrors left-side parts using negative scale.
   // Reverse vertex order for correct outward-facing triangle normals.
   if(obj.matrixWorld.determinant()<0){
    for(const name of ['position','normal']){
     const a=geom.getAttribute(name);
     for(let i=0;i<a.count;i+=3){
      const x=a.getX(i+1),y=a.getY(i+1),z=a.getZ(i+1);
      a.setXYZ(i+1,a.getX(i+2),a.getY(i+2),a.getZ(i+2));a.setXYZ(i+2,x,y,z);
     }
    }
   }
   if(geom!==g)g.dispose();
   (buckets.get(key)||buckets.set(key,[]).get(key)).push(geom);
  });
  const merged=new Map();
  for(const [key,arr] of buckets){
   const g=mergeGeometries(arr,false);
   arr.forEach(a=>a.dispose());
   if(g){g.computeBoundingBox();g.computeBoundingSphere();merged.set(key,g);}
  }
  gltf.scene.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();(Array.isArray(obj.material)?obj.material:[obj.material]).forEach(m=>m?.dispose());}});
  if(Object.keys(labels).some(k=>!merged.has(k)))throw Error('Modelo incompleto');
  return merged;
 })().catch(e=>{meshPromise=null;throw e;});
 return meshPromise;
}
function createElement(tag,css='',txt=''){
 const el=document.createElement(tag);if(css)el.style.cssText=css;if(txt)el.textContent=txt;return el;
}
function createView(){
 const root=createElement('div','width:100%;min-width:0;display:grid;gap:8px;align-content:start;');
 root.className='muscle-3d-view';
 const stage=createElement('div','position:relative;width:100%;height:clamp(315px,54vh,450px);overflow:hidden;border-radius:18px;background:radial-gradient(ellipse at 50% 36%,rgba(145,137,127,.16),rgba(96,94,90,.035));');
 const status=createElement('span','position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:16px;pointer-events:none;font-size:13px;','Preparando anatomia 3D…');status.setAttribute('role','status');stage.append(status);
 const bar=createElement('div','display:flex;gap:6px;flex-wrap:wrap;justify-content:center;');
 const footer=createElement('div','text-align:center;line-height:1.35;font-size:11px;opacity:.78;','Arraste para girar • toque para selecionar • use +/− para ampliar.');
 const credit=createElement('a','','Z-Anatomy / BodyParts3D · CC BY-SA 4.0');credit.href='./assets/anatomy/LICENSE.md';credit.target='_blank';credit.rel='noopener noreferrer';footer.append(document.createElement('br'),credit);
 root.append(stage,bar,footer);
 let options={},lastSide='front',yaw=0,pitch=0,zoom=1,renderer=null,scene=null,camera=null,THREE=null,meshes=[],observer=null,frame=0,disposed=false,ready=false,failed=false,center=null,size=null;
 const pointers=new Map();let moved=false,startDist=0,startZoom=1;
 function draw(){
  frame=0;if(!renderer||!ready||!root.isConnected)return;
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  renderer.setSize(w,h,false);const aspect=w/h;
  // Fit full body to the narrowest viewport. Pan is not permitted, rotate/zoom only.
  const radius=Math.max(size.y*.54,size.x*.58/aspect);
  camera.left=-radius*aspect;camera.right=radius*aspect;camera.top=radius;camera.bottom=-radius;camera.zoom=zoom;
  camera.position.set(center.x+3*Math.sin(yaw)*Math.cos(pitch),center.y+3*Math.sin(pitch),center.z+3*Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(center);camera.updateProjectionMatrix();renderer.render(scene,camera);
 }
 function redraw(){if(!frame&&!disposed)frame=requestAnimationFrame(draw);}
 function preset(side){yaw=side==='back'?Math.PI:0;pitch=0;lastSide=side;redraw();}
 const ctl=(text,title,fn)=>{const b=createElement('button','min-width:33px;',text);b.type='button';b.className='secondary compact';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',fn);bar.append(b);};
 ctl('Frente','Vista frontal',()=>preset('front'));
 ctl('Costas','Vista posterior',()=>preset('back'));
 ctl('↺','Girar à esquerda',()=>{yaw-=Math.PI/8;redraw();});
 ctl('↻','Girar à direita',()=>{yaw+=Math.PI/8;redraw();});
 ctl('−','Reduzir ampliação',()=>{zoom=Math.max(.8,zoom/1.15);redraw();});
 ctl('+','Aumentar ampliação',()=>{zoom=Math.min(2.1,zoom*1.15);redraw();});
 function updateMaterials(){
  const selected=new Set(options.selected||[]);
  for(const m of meshes){
   const isSelected=selected.has(m.userData.key);
   m.material.color.set(isSelected?'#2ab88f':m.userData.key==='bone'?'#e3d4bd':m.userData.key==='other'?'#b27969':'#a14f4a');
   m.material.emissive?.set(isSelected?'#0b3429':'#120504');
  }
  redraw();
 }
 function pick(e){
  const r=renderer.domElement.getBoundingClientRect(),pointer=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
  const caster=new THREE.Raycaster();caster.setFromCamera(pointer,camera);
  const hit=caster.intersectObjects(meshes,false)[0];
  const key=hit?.object.userData.key;
  if(Object.hasOwn(labels,key)){
   options.onToggle?.(key);status.textContent=labels[key];status.style.cssText='position:absolute;left:8px;bottom:8px;font-size:12px;pointer-events:none;padding:5px 8px;border-radius:8px;background:#151919;color:#fff;';
  }
 }
 function controls(c){
  c.style.cssText='width:100%;height:100%;display:block;touch-action:none;cursor:grab;';c.tabIndex=0;c.setAttribute('aria-label','Modelo muscular 3D; use os botões e a lista de grupos musculares para navegação acessível.');
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  c.addEventListener('pointerdown',e=>{e.preventDefault();c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});if(pointers.size===1)moved=false;else if(pointers.size===2){startDist=distance();startZoom=zoom;moved=true;}});
  c.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old)return;const dx=e.clientX-old.x,dy=e.clientY-old.y;pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});if(Math.hypot(e.clientX-old.sx,e.clientY-old.sy)>5)moved=true;if(pointers.size===1&&moved){yaw-=dx*.012;pitch=Math.max(-.55,Math.min(.55,pitch+dy*.006));redraw();}else if(pointers.size===2&&startDist>0){zoom=Math.max(.8,Math.min(2.1,startZoom*distance()/startDist));redraw();}});
  c.addEventListener('pointerup',e=>{if(!moved&&pointers.size===1&&ready)pick(e);pointers.delete(e.pointerId);});
  c.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);moved=true;});
  c.addEventListener('wheel',e=>{if(!e.ctrlKey&&e.deltaY!==0)return;e.preventDefault();zoom=Math.max(.8,Math.min(2.1,zoom*Math.exp(-e.deltaY*.003)));redraw();},{passive:false});
  c.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();yaw+=(e.key==='ArrowLeft'?-1:1)*Math.PI/12;redraw();}});
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback('O navegador interrompeu o 3D. Use o atlas.');});
 }
 function fallback(text){failed=true;ready=false;status.textContent=text;renderer?.domElement.remove();options.onFallback?.(text);}
 async function initialize(){
  try{
   const lib=await loadLibrary();THREE=lib.THREE;if(disposed)return;
   renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
   scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
   scene.add(new THREE.HemisphereLight(0xffede1,0x372923,2.05));
   const key=new THREE.DirectionalLight(0xffe6d6,3.1);key.position.set(3,5,6);scene.add(key);
   const fill=new THREE.DirectionalLight(0xb6d5ed,1.25);fill.position.set(-3,2,-4);scene.add(fill);
   const geometries=await loadGeometry(lib);if(disposed)return;
   for(const [key,geom] of geometries){
    const m=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({roughness:.68,metalness:0,side:THREE.DoubleSide}));
    m.userData.key=key;scene.add(m);meshes.push(m);
   }
   const box=new THREE.Box3();for(const mesh of meshes)box.expandByObject(mesh);
   center=box.getCenter(new THREE.Vector3());size=box.getSize(new THREE.Vector3());
   controls(renderer.domElement);stage.prepend(renderer.domElement);status.textContent='';status.style.display='none';ready=true;
   observer=new ResizeObserver(redraw);observer.observe(stage);updateMaterials();options.onReady?.();redraw();
  }catch(e){if(!disposed)fallback('3D indisponível neste dispositivo. Use o atlas anatômico.');}
 }
 function mount(container,next){
  options=next;container.append(root);
  const side=next.side||'front';if(side!==lastSide)preset(side);
  if(failed)options.onFallback?.('3D indisponível. Use o atlas anatômico.');
  if(ready){updateMaterials();options.onReady?.();}
  return view;
 }
 function dispose(){
  if(disposed)return;disposed=true;cancelAnimationFrame(frame);observer?.disconnect();
  meshes.forEach(m=>m.material.dispose());renderer?.dispose();root.remove();
  if(singleton===view)singleton=null;
 }
 const view={mount,dispose,get root(){return root;},update(next){options={...options,...next};updateMaterials();}};
 queueMicrotask(initialize);return view;
}
// Call after rendering bodyMap(). Reuses the same canvas/geometry when the DOM is rebuilt.
export function mountMuscle3D(container,options={}){
 if(!container)throw Error('Contêiner 3D ausente');
 return (singleton??=createView()).mount(container,options);
}
export function disposeMuscle3D(){singleton?.dispose();}
