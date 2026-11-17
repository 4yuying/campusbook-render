import {ACESFilmicToneMapping,AmbientLight,HemisphereLight,DirectionalLight,PointLight,Color,OrthographicCamera,PerspectiveCamera,PCFSoftShadowMap,Scene,Vector3,WebGLRenderer} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import rooms from './rooms.json';
import assets from './blender-assets.json';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const loading=new Map();
function disposeAsset(model){const geometries=new Set(),materials=new Set(),textures=new Set();model.traverse(n=>{if(n.isMesh){geometries.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}}});geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());textures.forEach(x=>x.dispose())}
function assetFeedback(panel,state,event){
 if(!panel)return;
 panel.hidden=state==='ready';panel.dataset.state=state;
 const text=panel.querySelector('span'),bar=panel.querySelector('progress'),retry=panel.querySelector('button');
 retry.hidden=state!=='failed';bar.hidden=state==='failed';
 if(state==='failed'){text.textContent='3D unavailable. The floor-plan preview is still usable.';return}
 if(event?.lengthComputable&&event.total>0){bar.max=event.total;bar.value=Math.min(event.loaded,event.total);text.textContent=`Downloading 3D · ${Math.round(bar.value/event.total*100)}%`}
 else {bar.removeAttribute('value');text.textContent='Loading 3D scene…'}
}
function acquireAsset(path,onProgress){
 const url=new URL(path,document.baseURI).href;let entry=loading.get(url);
 if(!entry){entry={refs:0,model:null};loading.set(url,entry);entry.promise=new GLTFLoader().loadAsync(url,onProgress).then(g=>{entry.model=g.scene;if(entry.refs===0)disposeAsset(entry.model);return entry.model}).catch(error=>{if(loading.get(url)===entry)loading.delete(url);throw error})}
 entry.refs++;let released=false,instance;
 return {ready:entry.promise.then(base=>{if(released)return null;instance=base.clone(true);return instance}),release(){if(released)return;released=true;instance?.removeFromParent();if(--entry.refs===0){if(loading.get(url)===entry)loading.delete(url);if(entry.model)disposeAsset(entry.model)}}};
}
let prepared;
function cancelPrepared(){prepared?.lease.release();prepared=undefined}
function createEnvironment(build){
 const scene=new Scene();scene.add(new AmbientLight('#edf3fb',.7));scene.add(new HemisphereLight('#edf4ff','#c5b9c8',1.65));
 const sun=new DirectionalLight('#fff6ee',2.25);sun.castShadow=true;sun.shadow.bias=-.0001;sun.shadow.mapSize.set(innerWidth>=900?2048:1024,innerWidth>=900?2048:1024);sun.shadow.normalBias=.04;scene.add(sun);
 let renderer;try{renderer=new WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace='srgb';renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFSoftShadowMap;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.domElement.setAttribute('aria-hidden','true');return build({scene,sun,dispose:()=>scene.clear()},renderer)}catch(e){renderer?.dispose();throw e}
}
function makeFloor(plan){return createEnvironment((world,renderer)=>{
 const {scene,sun}=world,viewport=plan.querySelector('.plan-scroll'),drawing=viewport.querySelector('svg');
 const camera=new OrthographicCamera(-430,430,665,-665,.1,3000);camera.up.set(0,0,-1);camera.position.set(430,1800,665);camera.lookAt(430,0,665);
 sun.position.set(-100,900,-100);sun.target.position.set(430,0,665);scene.add(sun.target);Object.assign(sun.shadow.camera,{left:-900,right:900,top:1100,bottom:-1100,far:2400});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=1.1;
 const canvas=renderer.domElement;canvas.className='floor-environment';viewport.prepend(canvas);
 viewport.classList.remove('environment-ready','building-ready');
 const path=assets.floors[Number(plan.id.slice(-1))].file;plan.dataset.building='loading';plan.dataset.modelSource=path;
 const hover=new PointLight('#f5d8e8',250,210,1);scene.add(hover);hover.visible=false;
 let alive=true,model,frame=0,selected;
 function render(){frame=0;if(!alive||plan.hidden||document.hidden||document.body.dataset.screen!=='home')return;if(!drawing.clientWidth||!drawing.clientHeight)return;renderer.setSize(drawing.clientWidth,drawing.clientHeight,false);renderer.render(scene,camera)}
 const queue=()=>{if(!frame)frame=requestAnimationFrame(render)};
 function highlight(e){const target=e.target.closest?.('.plan-room,.plan-stair');if(!target||!drawing.contains(target))return;selected?.classList.remove('is-hovered');selected=target;target.classList.add('is-hovered');const r=rooms.find(r=>r.id===target.dataset.roomId);hover.position.set(r?915-r.point[1]:+target.dataset.x,35,r?r.point[0]-10:+target.dataset.y);hover.visible=true;queue()}
 function clear(){selected?.classList.remove('is-hovered');selected=undefined;hover.visible=false;queue()}
 drawing.addEventListener('pointerover',highlight);drawing.addEventListener('focusin',highlight);drawing.addEventListener('pointerleave',clear);drawing.addEventListener('focusout',clear);
 const observer=new ResizeObserver(queue);observer.observe(viewport);const routes=new MutationObserver(queue);routes.observe(document.body,{attributes:true,attributeFilter:['data-screen']});document.addEventListener('campusbook:floor',queue);
 const feedback=plan.querySelector('.asset-feedback');assetFeedback(feedback,'loading');
 const lease=acquireAsset(path,e=>{if(alive)assetFeedback(feedback,'loading',e)});lease.ready.then(instance=>{if(!alive||!instance){lease.release();return}model=instance;model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true});scene.add(model);plan.dataset.building='ready';assetFeedback(feedback,'ready');viewport.classList.add('environment-ready','building-ready');queue()}).catch(()=>{plan.dataset.building='fallback';assetFeedback(feedback,'failed')});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();viewport.classList.remove('environment-ready','building-ready')});canvas.addEventListener('webglcontextrestored',()=>{if(model){viewport.classList.add('environment-ready','building-ready');queue()}});
 queue();return()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();routes.disconnect();document.removeEventListener('campusbook:floor',queue);drawing.removeEventListener('pointerover',highlight);drawing.removeEventListener('focusin',highlight);drawing.removeEventListener('pointerleave',clear);drawing.removeEventListener('focusout',clear);lease.release();canvas.remove();world.dispose();renderer.dispose();renderer.forceContextLoss()};
})}
function makeInterior(content,room){return createEnvironment((world,renderer)=>{
 const {scene,sun}=world,asset=assets.rooms[room.id],windowPolicy=asset.view,kind=asset.kind;
 const camera=new PerspectiveCamera(63,1,.05,100);scene.background=new Color('#e9f1fa');sun.intensity=2.25;
 const angle={right:0,left:Math.PI,back:Math.PI/2,front:-Math.PI/2}[windowPolicy.side]??0;sun.position.set(15*Math.cos(angle)-4*Math.sin(angle),6,-15*Math.sin(angle)-4*Math.cos(angle));Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,far:70});sun.shadow.camera.updateProjectionMatrix();
 const view=renderer.domElement;view.className='interior-canvas';view.dataset.windowSide=windowPolicy.side??'none';view.dataset.windowView=windowPolicy.view;view.dataset.floorElevation=String(windowPolicy.elevation);view.dataset.groundY=String(windowPolicy.groundY);view.dataset.modelSource=asset.file;view.tabIndex=0;view.setAttribute('role','img');view.removeAttribute('aria-hidden');view.setAttribute('aria-label',`Illustrative ${room.name} interior. Drag or use arrow keys to look around.`);content.append(view);
 let model,alive=true;
 content.dataset.modelState='loading';
 const feedback=document.querySelector('#room-asset-feedback');assetFeedback(feedback,'loading');
 const lease=prepared?.path===asset.file?prepared.lease:acquireAsset(asset.file,e=>{if(alive)assetFeedback(feedback,'loading',e)});if(prepared?.lease===lease)prepared=undefined;lease.ready.then(instance=>{if(!alive||!instance){lease.release();return}model=instance;model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true});scene.add(model);content.dataset.modelState='ready';assetFeedback(feedback,'ready');content.classList.add('interior-ready');document.querySelector('.room-view-tools').hidden=false;introStart=performance.now();queue()}).catch(()=>{if(alive){content.dataset.modelState='unavailable';assetFeedback(feedback,'failed');document.querySelector('#preview-caption').textContent='Floor-plan preview · 3D scene unavailable'}});
    const initialYaw = (windowPolicy.side === 'left' ? -.38 : windowPolicy.side === 'right' ? .32 : 0) + ({
      clinic: -.25, robotics: .35, storage: .4, music: -.3, band: .25,
      library: .4, 'kindergarten-library': .25, office: -.2, utility: .25, cafeteria: .25, computer: .25, physics: .2, chemistry: .2, biology: .25, 'plastic-workshop': .25, 'science-storage': .4, 'art-studio': .2,
    }[kind] ?? 0) * .35;
    const initialPitch = ['kindergarten','kindergarten-library','storage'].includes(kind) ? -.15 : -.08;
    let yaw = initialYaw, pitch = initialPitch, targetYaw=initialYaw, targetPitch=initialPitch, drag, frame = 0, introStart;
    let visible = true;
    function draw(now) {
      frame = 0;
      if (!visible || !view.isConnected || renderer.getContext().isContextLost()) return;
      const t = introStart === undefined || reduced.matches ? 1 : Math.min(1, (now - introStart) / 600);
      const ease = 1 - (1 - t) ** 3;
      const damping=reduced.matches?1:.24;
      yaw+=(targetYaw-yaw)*damping;pitch+=(targetPitch-pitch)*damping;
      camera.fov=54-ease*6;camera.updateProjectionMatrix();
      camera.position.set(Math.sin(yaw)*10.2, 14-ease*5.8+pitch*4, Math.cos(yaw)*10.2);
      const look = new Vector3(0, .7, -.8);
      camera.lookAt(look);
      if(model)renderer.render(scene, camera);
      if (t < 1 || Math.abs(targetYaw-yaw)>.0006 || Math.abs(targetPitch-pitch)>.0006) queue();
    }
    function queue() { if (!frame && visible) frame = requestAnimationFrame(draw); }
    function resize() {
      const w = content.clientWidth, h = content.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      queue();
    }
    function reset() { yaw = targetYaw = initialYaw; pitch = targetPitch = initialPitch; introStart = undefined; queue(); }
    view.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return;
      drag = { x: event.clientX, y: event.clientY, yaw:targetYaw, pitch:targetPitch };
      view.classList.add('is-dragging');
      introStart = undefined;
      view.setPointerCapture(event.pointerId);
    });
    view.addEventListener('pointermove', event => {
      if (!drag) return;
      targetYaw = drag.yaw - (event.clientX - drag.x) * .004;
      targetPitch = Math.max(-.65, Math.min(.4, drag.pitch + (event.clientY - drag.y) * .003));
      queue();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(event, () => { drag = undefined; view.classList.remove('is-dragging'); });
    view.addEventListener('keydown', event => {
      const keys = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] };
      if (!keys[event.key]) return;
      event.preventDefault(); introStart = undefined;
      targetYaw += keys[event.key][0];
      targetPitch = Math.max(-.65, Math.min(.4, targetPitch + keys[event.key][1])); queue();
    });
    view.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      if (!view.isConnected) return;
      content.classList.remove('interior-ready');
      document.querySelector('.room-view-tools').hidden = true;
      document.querySelector('#preview-caption').textContent = 'Floor-plan preview · Room photo coming later';
    });
    view.addEventListener('webglcontextrestored', () => {
      if (!view.isConnected) return;
      if(!model)return;
      content.classList.add('interior-ready');
      document.querySelector('.room-view-tools').hidden = false;
      document.querySelector('#preview-caption').textContent = 'Illustrative interior · Classroom photos coming later';
      queue();
    });
    const observer = new ResizeObserver(resize); observer.observe(content);
    const resetButton = document.querySelector('#room-look-reset');
    resetButton.addEventListener('click', reset);
    const visibility = () => { visible = !document.hidden && document.body.dataset.screen === 'booking'; if (visible) queue(); };
    document.addEventListener('visibilitychange', visibility);
    const routeObserver = new MutationObserver(visibility);
    routeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
    const motionChanged = () => { introStart = undefined; queue(); };
    reduced.addEventListener('change', motionChanged);
    resize(); introStart = performance.now(); queue();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); routeObserver.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      reduced.removeEventListener('change', motionChanged);
      resetButton.removeEventListener('click', reset);
      alive=false;lease.release();view.remove();world.dispose(); renderer.dispose(); renderer.forceContextLoss();
      content.classList.remove('interior-ready');
    };
  });
}
export function mountEnvironment() {
  const disposers = new Map();
  const mountFloor=plan=>{disposers.get(plan)?.();try{disposers.set(plan,makeFloor(plan))}catch{plan.dataset.building='fallback';assetFeedback(plan.querySelector('.asset-feedback'),'failed')}};
  document.querySelectorAll('.retry-floor-scene').forEach(button=>button.addEventListener('click',()=>mountFloor(button.closest('.floor-plan'))));
  const floorObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      floorObserver.unobserve(entry.target);
      mountFloor(entry.target);
    }
  }, { rootMargin: '500px' });
  document.querySelectorAll('.floor-plan').forEach(plan => floorObserver.observe(plan));
  document.addEventListener('campusbook:cancel-prepare',cancelPrepared);
  document.addEventListener('campusbook:prepare-room',event=>{const asset=assets.rooms[event.detail.room.id];if(asset){cancelPrepared();prepared={path:asset.file,lease:acquireAsset(asset.file)};event.detail.ready=prepared.lease.ready}});
  const content = document.querySelector('#room-preview-content');
  const tools = document.querySelector('.room-view-tools');
  let disposeInterior;
  function showInterior() {
    disposeInterior?.(); disposeInterior = undefined; tools.hidden = true;
    if (document.querySelector('#booking-screen').dataset.preview!=='3d') {document.querySelector('#room-asset-feedback').hidden=true;return;}
    if (content.querySelector('img')) return;
    const room = rooms.find(room => room.id === content.dataset.roomId);
    if (!room) return;
    try {
      disposeInterior = makeInterior(content, room);
      tools.hidden = content.dataset.modelState !== 'ready';
      document.querySelector('#preview-caption').textContent = 'Illustrative interior · Classroom photos coming later';
    } catch { content.classList.remove('interior-ready');content.dataset.modelState='unavailable';assetFeedback(document.querySelector('#room-asset-feedback'),'failed');document.querySelector('#preview-caption').textContent='Floor-plan preview · 3D scene unavailable'; }
  }
  document.addEventListener('campusbook:room', showInterior);
  document.querySelector('#retry-room-scene').addEventListener('click',showInterior);
  if (content.dataset.roomId) showInterior();
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelPrepared();
    floorObserver.disconnect(); disposers.forEach(dispose => dispose()); disposeInterior?.();
    document.removeEventListener('campusbook:room', showInterior);
  }, { once: true });
}
