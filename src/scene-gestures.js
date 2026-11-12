// The floor is a continuous scene. Gestures never change the selected floor.
export function mountSceneGestures(){
 const fit=document.querySelector('#fit-campus'),states=new WeakMap();
 for(const plan of document.querySelectorAll('.floor-plan')){
  const surface=plan.querySelector('.plan-scroll'),drawing=plan.querySelector('svg');
  const state={zoom:1.08,x:0,y:0};states.set(plan,state);
  const points=new Map();let drag,pinch,blockUntil=0;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function apply(){const mx=Math.max(14,(drawing.clientWidth*state.zoom-innerWidth)/2+20),my=Math.max(25,(drawing.clientHeight*state.zoom-(innerHeight-150))/2+35);state.x=clamp(state.x,-mx,mx);state.y=clamp(state.y,-my,my);plan.style.setProperty('--scene-zoom',String(state.zoom));plan.style.setProperty('--scene-x',state.x+'px');plan.style.setProperty('--scene-y',state.y+'px')}
  const distance=()=>{const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};
  surface.addEventListener('pointerdown',e=>{blockUntil=0;if(!e.isPrimary&&e.pointerType!=='touch')return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={x:e.clientX,y:e.clientY,panX:state.x,panY:state.y,moved:false};if(points.size===2)pinch={distance:distance(),zoom:state.zoom}});
  surface.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2&&pinch){state.zoom=clamp(pinch.zoom*distance()/Math.max(1,pinch.distance),1,2.8);drag.moved=true;surface.setPointerCapture(e.pointerId);apply();return}if(!drag||points.size!==1)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;drag.moved=true;surface.classList.add('is-panning');surface.setPointerCapture(e.pointerId);state.x=drag.panX+dx;state.y=drag.panY+dy;apply()});
  for(const event of['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,e=>{points.delete(e.pointerId);if(drag?.moved)blockUntil=performance.now()+300;if(!points.size){drag=pinch=undefined;surface.classList.remove('is-panning')}});
  surface.addEventListener('click',e=>{if(performance.now()<blockUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
  surface.addEventListener('wheel',e=>{if(plan.hidden||document.body.dataset.screen!=='home')return;e.preventDefault();state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.0011),1,2.8);apply()},{passive:false});
  drawing.addEventListener('focusin',e=>{const r=e.target.getBoundingClientRect();if(r.top<120)state.y+=120-r.top;if(r.bottom>innerHeight-100)state.y-=r.bottom-(innerHeight-100);if(r.left<12)state.x+=12-r.left;if(r.right>innerWidth-12)state.x-=r.right-(innerWidth-12);apply()});
  fit.addEventListener('click',()=>{if(plan.hidden)return;state.zoom=1;state.x=state.y=0;apply()});
  window.addEventListener('resize',apply);apply();
 }
}
