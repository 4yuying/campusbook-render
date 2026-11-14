import {orientRoomLabels} from './map-labels.js';
// Gestures, search and zoom never switch floors. Only staircase navigation does.
export function mountSceneGestures(){
 const fit=document.querySelector('#fit-campus'),states=new Map(),search=document.querySelector('#map-search'),results=document.querySelector('#map-results'),status=document.querySelector('#map-search-status');
 const searchToggle=document.querySelector('#toggle-map-search'),searchPanel=document.querySelector('#map-search-panel');
 const closeSearch=()=>{searchPanel.hidden=true;searchToggle.setAttribute('aria-expanded','false')};
 searchToggle.addEventListener('click',()=>{const opening=searchPanel.hidden;searchPanel.hidden=!opening;searchToggle.setAttribute('aria-expanded',String(opening));if(opening){searchRooms();search.focus()}});
 document.addEventListener('pointerdown',event=>{if(!searchPanel.hidden&&!searchPanel.contains(event.target)&&!searchToggle.contains(event.target))closeSearch()});
 const allRooms=JSON.parse(document.querySelector('#room-data').textContent);
 const active=()=>[...states.keys()].find(p=>!p.hidden);
 const normalize=s=>s.toLowerCase().replace(/\s+/g,'');
 function matches(room,term){const code=normalize(room.code??''),alias=code.replace(/^(\d+)([a-z])$/,'$2$1');return normalize(`${room.name} ${room.type}`).includes(term)||code.includes(term)||alias.includes(term)}
 function searchRooms(){const plan=active();if(!plan)return;const floor=Number(plan.id.slice(-1)),term=normalize(search.value.trim());results.replaceChildren();results.hidden=!term;if(!term){status.textContent='';return}const found=allRooms.filter(r=>r.floor===floor&&matches(r,term));for(const room of found.slice(0,8)){const button=document.createElement('button');button.type='button';button.textContent=`${room.code??room.name} · ${room.name}`;button.addEventListener('click',()=>{states.get(plan).locate(room.id);results.hidden=true;closeSearch();status.textContent=`Located ${room.code??room.name} on floor ${floor}. Tap its label to open.`});results.append(button)}status.textContent=found.length?`${found.length} ${found.length===1?'room':'rooms'} on this floor${found.length>8?' · refine your search':''}`:'No match on this floor. Use the stairs to search the other floor.';}
 for(const plan of document.querySelectorAll('.floor-plan')){
  const surface=plan.querySelector('.plan-scroll'),drawing=plan.querySelector('svg');const state={zoom:1,x:0,y:0};
  const points=new Map();let drag,pinch,blockUntil=0,lastDesktop;
  function orientLabels(desktop){
   if(lastDesktop===desktop)return;lastDesktop=desktop;plan.dataset.orientation=desktop?'landscape':'portrait';
   orientRoomLabels(drawing,desktop);
   for(const text of drawing.querySelectorAll('.plaza-label,.stair-text')){
    if(!text.dataset.baseX){text.dataset.baseX=text.getAttribute('x');text.dataset.baseY=text.getAttribute('y')}
    const stair=text.classList.contains('stair-text'),x=Number(text.dataset.baseX)+(desktop&&stair?43:0),y=Number(text.dataset.baseY)-(desktop&&stair?43:0);
    text.setAttribute('x',x);text.setAttribute('y',y);text.setAttribute('transform',desktop?`rotate(90 ${x} ${y})`:'');
   }
   for(const group of drawing.querySelectorAll('.plan-zones>g')){if(!group.dataset.baseTransform)group.dataset.baseTransform=group.getAttribute('transform');group.setAttribute('transform',group.dataset.baseTransform+(desktop?' rotate(90)':''))}
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function apply(){const desktop=innerWidth>=900;orientLabels(desktop);const visualWidth=desktop?drawing.clientHeight:drawing.clientWidth,visualHeight=desktop?drawing.clientWidth:drawing.clientHeight;const mx=Math.max(14,(visualWidth*state.zoom-innerWidth)/2+24),my=Math.max(25,(visualHeight*state.zoom-(innerHeight-180))/2+55);state.x=clamp(state.x,-mx,mx);state.y=clamp(state.y,-my,my);plan.style.setProperty('--scene-zoom',String(state.zoom));plan.style.setProperty('--scene-x',state.x+'px');plan.style.setProperty('--scene-y',state.y+'px');plan.dataset.zoom=state.zoom.toFixed(2);plan.dataset.labels=innerWidth<900&&state.zoom<1.6?'overview':'rooms';if(!plan.hidden){document.querySelector('#map-zoom-value').textContent=Math.round(state.zoom*100)+'%';document.querySelector('#map-zoom-in').disabled=state.zoom>=4.5;document.querySelector('#map-zoom-out').disabled=state.zoom<=1}}
  function zoom(mult){state.zoom=clamp(state.zoom*mult,1,4.5);apply()}
  function locate(id){plan.querySelectorAll('.is-located').forEach(e=>e.classList.remove('is-located'));const anchor=[...plan.querySelectorAll('.plan-room')].find(e=>e.dataset.roomId===id);if(!anchor)return;state.zoom=Math.max(2.5,state.zoom);state.x=state.y=0;anchor.classList.add('is-located');apply();const r=anchor.querySelector('.room-tag').getBoundingClientRect();state.x+=innerWidth/2-(r.left+r.width/2);state.y+=(innerHeight+180)/2-(r.top+r.height/2);apply();anchor.focus({preventScroll:true})}
  states.set(plan,{apply,zoom,locate});
  const distance=()=>{const a=[...points.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};
  surface.addEventListener('pointerdown',e=>{blockUntil=0;if(!e.isPrimary&&e.pointerType!=='touch')return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={x:e.clientX,y:e.clientY,panX:state.x,panY:state.y,moved:false};if(points.size===2)pinch={distance:distance(),zoom:state.zoom}});
  surface.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2&&pinch){state.zoom=clamp(pinch.zoom*distance()/Math.max(1,pinch.distance),1,4.5);drag.moved=true;surface.setPointerCapture(e.pointerId);apply();return}if(!drag||points.size!==1)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<7)return;drag.moved=true;surface.classList.add('is-panning');surface.setPointerCapture(e.pointerId);state.x=drag.panX+dx;state.y=drag.panY+dy;apply()});
  for(const event of['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,e=>{points.delete(e.pointerId);if(drag?.moved)blockUntil=performance.now()+300;if(!points.size){drag=pinch=undefined;surface.classList.remove('is-panning')}});
  surface.addEventListener('click',e=>{if(performance.now()<blockUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
  surface.addEventListener('wheel',e=>{if(plan.hidden||document.body.dataset.screen!=='home')return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0011))},{passive:false});
  drawing.addEventListener('focusin',e=>{if(points.size)return;if(!e.target.closest('.plan-room,.plan-stair'))return;const r=e.target.getBoundingClientRect();if(r.top<205)state.y+=205-r.top;if(r.bottom>innerHeight-105)state.y-=r.bottom-(innerHeight-105);if(r.left<12)state.x+=12-r.left;if(r.right>innerWidth-12)state.x-=r.right-(innerWidth-12);apply()});
  fit.addEventListener('click',()=>{if(plan.hidden)return;state.zoom=1;state.x=state.y=0;plan.querySelectorAll('.is-located').forEach(e=>e.classList.remove('is-located'));apply()});
  window.addEventListener('resize',apply);apply();
 }
 for(const [id,mult] of [['map-zoom-in',1.4],['map-zoom-out',1/1.4]])document.querySelector('#'+id).addEventListener('click',()=>states.get(active())?.zoom(mult));
 search.addEventListener('input',searchRooms);search.addEventListener('keydown',e=>{if(e.key==='Escape'){results.hidden=true;closeSearch();searchToggle.focus()}if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus()}});
 document.addEventListener('campusbook:floor',()=>{closeSearch();search.value='';results.hidden=true;status.textContent='';requestAnimationFrame(()=>states.get(active())?.apply())});
 document.addEventListener('campusbook:map-visible',()=>{closeSearch();states.get(active())?.apply();searchRooms()});
}
