const rooms = new Map(JSON.parse(document.querySelector('#room-data').textContent).map(room => [room.id, room]));
const schoolRules = JSON.parse(document.querySelector('#school-rules').textContent);
const photos = JSON.parse(document.querySelector('#photo-data').textContent);
const home = document.querySelector('#floor-home');
const start = document.querySelector('#start-screen');
const directory = document.querySelector('#directory-screen');
let bookingOrigin = '#directory';
const booking = document.querySelector('#booking-screen');
const requests = document.querySelector('#requests-screen');
const form = document.querySelector('#request-form');
const error = document.querySelector('#error');
const submit = document.querySelector('#submit');
const connection = document.querySelector('#connection');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Earlier device-only practice records are preserved but never imported as shared reservations.
let authEpoch=0;
let account=null, sharedRecords=[], checkedAt=null, sharedError='', fresh=false, authBusy=false;
let retryKey=crypto.randomUUID(), draftAttempted=false, preparedRequest=null;
const draftKey = room => `campusbook.draft.${account?.id ?? 'signed-out'}.${room}`;
const today = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[char]));
const statuses = { pending: 'Pending', approved: 'Approved', declined: 'Declined', cancelled: 'Cancelled' };
let schoolAuth={schoolOnly:true,googleReady:false},occupancy=[],occupancyError='',occupancyChecked=null;
let current = 'landing';
let activeRoom;
let lastRoom;
let mapScroll = 0;
let activeFloor = 1;
try { activeFloor = sessionStorage.getItem('campusbook.activeFloor') === '2' ? 2 : 1; } catch {}
let busy = false;
let receipt = '';
let transition;
let navigation = 0;
let pendingHash;

async function api(path,{method='GET',body,retry}={}) {
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),method==='GET'?65000:12000);
  const slow=method==='GET'?setTimeout(()=>setServerState('Connecting to the shared service. The free server may need about a minute to wake up.',false),1500):null;
  try {
    const response=await fetch(`/api/${path}`,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','X-CampusBook-Request':'1',...(retry?{'Idempotency-Key':retry}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const data=await response.json();if(!response.ok){const error=new Error(data.error??'Request failed. Refresh and retry.');error.status=response.status;if(response.status===401&&!['login','register'].includes(path)){authEpoch++;account=null;sharedRecords=[];fresh=false;renderAccount();renderRequests();if(activeRoom)updateBookingAccess()}throw error}if(method==='GET')setServerState('',false);return data;
  } catch(error) {if(!error.status&&method==='GET')setServerState('Could not verify the connection. Your saved drafts are retained.',true);if(!error.status)throw new Error(method==='GET'?'Could not verify the shared records. Reconnect and refresh.':'Submission was not verified. Your draft is retained. Retry unchanged or check My requests before starting another.');throw error}
  finally{clearTimeout(timer);clearTimeout(slow)}
}
function setServerState(message,retry){document.querySelector('#server-status').textContent=message;document.querySelector('#server-connection').hidden=!message;document.querySelector('#retry-server').hidden=!retry}
document.querySelector('#retry-server').addEventListener('click',()=>{setServerState('Retrying the shared connection…',false);void restoreAccount()});
function googleSignInMarkup(entry=false){
 const controls='<button type="button" class="google-start" aria-label="Continue with Google"><span class="entry-google-mark" aria-hidden="true">G</span><span>Sign in with Google</span></button><div class="google-button"></div><p class="google-error error" role="alert"></p>';
 if(!entry)return '<p>Sign in with your <strong>@pacificamerican.org</strong> Google account to book a classroom.</p>'+controls+'<p class="note"><a href="./privacy.html">Privacy</a></p>';
 return `<div class="entry-windowbar"><span class="entry-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="entry-windowname">campusbook</span></div><p class="entry-school">Pacific American School</p><h2 id="school-entry-title"><span class="entry-prompt" aria-hidden="true">›</span> CampusBook<span class="entry-cursor" aria-hidden="true"></span></h2><p class="entry-caption">Your campus. Your space.</p><p class="entry-domain">Book classrooms with your <strong>@pacificamerican.org</strong> account.</p><div class="entry-actions"><div class="entry-google">${controls}</div><a class="entry-guest" href="#directory"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 10-4m3 0c2-3 6 0 3 3l-3 3-3-3c-3-3 1-6 3-3Z"/></svg>Browse classrooms</a></div><div class="entry-footer"><a href="#map">Explore campus ↗</a><a href="./privacy.html">Privacy</a></div>`;
}
function renderAccount() {
 document.body.dataset.auth=account?'signed-in':'signed-out';
 if(!account&&schoolAuth.schoolOnly&&schoolAuth.googleReady)void prepareGoogle().catch(()=>{});
 start.setAttribute('aria-labelledby',account?'start-title':'school-entry-title');
 const school=document.querySelector('#school-auth');
 if(school)school.innerHTML=account?`<p><span class="member-status">Signed in</span><strong>${escapeHtml(account.email??account.username)}</strong></p><button type="button" id="home-sign-out">Sign out</button>`:googleSignInMarkup(true);
 if(schoolAuth.schoolOnly){document.querySelector('#account-panel').innerHTML=account?`<p>Signed in as <strong>${escapeHtml(account.email)}</strong></p><button type="button" id="sign-out">Sign out</button>`:googleSignInMarkup();renderOccupancy();return;}

 const panel=document.querySelector('#account-panel');
 panel.innerHTML=account?`<div class="account-row"><p>Signed in as <strong>${escapeHtml(account.username)}</strong> · ${account.role==='reviewer'?'Prototype reviewer':'Student'}</p><button id="sign-out" type="button">Sign out</button></div>`:
 `<form id="account-form" class="account-form"><h2>Sign in to the project prototype</h2><p class="note">Use a separate prototype password. This is not school SSO. New accounts are students; reviewer access is assigned separately.</p><label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[a-zA-Z0-9_.-]+" /></label><label>Password<input name="password" type="password" autocomplete="current-password" required minlength="12" maxlength="128" /></label><p id="auth-error" role="alert"></p><div class="dialog-actions"><button type="submit" name="action" value="login" class="primary">Sign in</button><button type="submit" name="action" value="register">Create student account</button></div></form>`;
}
function renderRequests() {
 const count=document.querySelector('#pending-count');const pending=sharedRecords.filter(r=>r.status==='pending');count.hidden=!account||!pending.length;count.textContent=String(pending.length);
 const view=document.querySelector('#view');
 if(!account){view.innerHTML='<p class="note">Sign in to view your own requests. Shared records are never read from device-only practice data.</p>';return}
 const cards=sharedRecords.map(r=>`<article class="request-row" data-record-id="${escapeHtml(r.id)}"><div><h3>${escapeHtml(rooms.get(r.room)?.name??'Room')} · ${escapeHtml(rooms.get(r.room)?.code??r.room)}</h3><p>${escapeHtml(r.date)} · ${escapeHtml(r.start)}–${escapeHtml(r.end)} · ${escapeHtml(r.size)} people</p>${account.role==='reviewer'?`<p>Requester: ${escapeHtml(r.requester??account.username)}</p>`:''}<p>${escapeHtml(r.purpose)}</p><p class="note">${r.status==='pending'?'Time held pending review. This is not permission to enter.':r.status==='approved'?'Approved in this project prototype. Confirm school permission with a teacher before using the space.':r.status==='declined'?'Declined: '+escapeHtml(r.reason):'Cancelled. This request no longer reserves a prototype time.'}</p><p class="note">Request ${escapeHtml(r.id.slice(0,8))} · Updated ${escapeHtml(new Date(r.updated_at).toLocaleString())}</p>
 ${fresh&&navigator.onLine&&account.role==='reviewer'&&r.status==='pending'?`<div class="review-actions"><label>Reason if declining<textarea data-reason maxlength="300" rows="2"></textarea></label><button type="button" data-action="approve" data-id="${escapeHtml(r.id)}" data-version="${r.version}">Approve</button><button type="button" data-action="decline" data-id="${escapeHtml(r.id)}" data-version="${r.version}">Decline</button></div>`:''}
 ${fresh&&navigator.onLine&&r.canCancel?`<button type="button" data-action="cancel" data-id="${escapeHtml(r.id)}" data-version="${r.version}">Cancel my request</button>`:''}</div><span class="badge ${escapeHtml(r.status)}">${fresh?'':'Last known '}${statuses[r.status]??'Unknown'}</span></article>`).join('');
 view.innerHTML=`${receipt?`<p class="inline-message" role="status">${escapeHtml(receipt)}</p>`:''}<div class="request-tools"><p class="note">${fresh?'Checked against shared records at '+escapeHtml(new Date(checkedAt).toLocaleTimeString()):'Not freshly verified. Cached status is not a current confirmation.'}</p><button type="button" id="refresh-requests">Refresh status</button></div>${sharedError?`<p class="error" role="alert">${escapeHtml(sharedError)}</p>`:''}${cards?`<div class="request-list">${cards}</div>`:'<p>No shared requests yet. <a href="#directory">Choose a room</a>.</p>'}`;
}
async function refreshRequests() {
 if(!account)return;const epoch=authEpoch;try {const data=await api('requests');if(epoch!==authEpoch)return;if(data.user&&data.user.id!==account?.id){account=data.user;renderAccount();if(activeRoom)updateBookingAccess()}sharedRecords=data.requests;checkedAt=data.checkedAt;fresh=true;sharedError=''}catch(e){if(epoch!==authEpoch)return;fresh=false;sharedError=e.message;if(e.status===401){account=null;sharedRecords=[];renderAccount()}}renderRequests();
}
let gisScript,googleReady,googleFlow,googleError;
function prepareGoogle(){
 if(googleReady)return googleReady;
 googleReady=(async()=>{
  const {clientId}=await api('auth/google/start',{method:'POST',body:{}});
  if(!gisScript)gisScript=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=resolve;script.onerror=()=>{gisScript=null;script.remove();reject(new Error('Sign in with Google載入失敗，請檢查網路後再試。'))};document.head.append(script)});
  await gisScript;
  googleFlow=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'openid email profile',hd:'pacificamerican.org',include_granted_scopes:false,callback:()=>{},error_callback:()=>googleError?.()});
 })().catch(e=>{googleReady=null;throw e});
 return googleReady;
}
async function beginGoogle(button){
 const container=button.parentElement,error=container.querySelector('.google-error');error.textContent='';
 try{
  if(!googleFlow){await prepareGoogle()}
  button.disabled=true;
  googleFlow.callback=async response=>{
   try{
    if(response.error||!response.access_token)throw new Error('Sign in with Google已取消，請再試一次。');
    const result=await api('auth/google',{method:'POST',body:{accessToken:response.access_token}});
    account=result.user;authEpoch++;sharedRecords=[];googleFlow=null;googleReady=null;renderAccount();await refreshRequests();await refreshOccupancy();if(activeRoom)updateBookingAccess();
   }catch(e){error.textContent=e.message;button.disabled=false;googleFlow=null;googleReady=null;void prepareGoogle().catch(()=>{})}
  };
  googleError=()=>{button.disabled=false;error.textContent='The sign-in window was closed or blocked. Please try again.'};
  googleFlow.requestAccessToken({prompt:'select_account'});
 }catch(e){error.textContent=e.message;button.disabled=false}
}
function renderOccupancy(){
 for(const [id,room]of [['shared-availability',null],['room-availability',activeRoom?.id]]){
  const panel=document.querySelector('#'+id);if(!panel)continue;
  if(!account){panel.innerHTML='<p class="note">School Google sign-in is required to view shared booking times.</p>';continue}
  const records=occupancy.filter(r=>!room||r.room===room);
  panel.innerHTML=`<h2>${room?'Room schedule':'Shared room schedule'}</h2><button class="refresh-availability" type="button">Refresh schedule</button><p class="note">${occupancyError?escapeHtml(occupancyError):occupancyChecked?'Checked at '+escapeHtml(new Date(occupancyChecked).toLocaleTimeString()):'Checking shared availability…'} Pending requests hold the time until reviewed or cancelled.</p>${occupancyChecked&&!occupancyError?(records.length?'<ul>'+records.map(r=>`<li><strong>${escapeHtml(rooms.get(r.room)?.code??r.room)}</strong> · ${escapeHtml(r.date)} · ${escapeHtml(r.start)}–${escapeHtml(r.end)} · ${r.status==='pending'?'Requested — awaiting review':'Approved'}${r.mine?' · Yours':''}</li>`).join('')+'</ul>':'<p>No active requests found. Your time is checked again when you submit.</p>'):''}`;
 }
}
async function refreshOccupancy(){if(!account){occupancy=[];occupancyChecked=null;renderOccupancy();return}const epoch=authEpoch;try{const data=await api('availability');if(epoch!==authEpoch)return;occupancy=data.reservations;occupancyChecked=data.checkedAt;occupancyError=''}catch(e){if(epoch!==authEpoch)return;occupancyError='Shared availability could not be refreshed. Reconnect before booking.';occupancyChecked=null}renderOccupancy()}
async function restoreAccount() {const epoch=authEpoch;let user;try{user=(await api('me')).user}catch{user=null}if(epoch!==authEpoch)return;account=user;renderAccount();if(account)await refreshRequests();else renderRequests();if(current==='booking')showBooking(activeRoom,true);await refreshOccupancy()}
function updateConnection() {
 connection.hidden=navigator.onLine;connection.textContent=navigator.onLine?'':'Offline: drafts are not submitted; reservation status needs a fresh connection.';
 if(!navigator.onLine){fresh=false;occupancyError='Offline — shared availability is not current.';occupancyChecked=null;renderRequests();renderOccupancy()}
 submit.disabled=!navigator.onLine||busy;
 document.querySelector('#confirm-request').disabled=!navigator.onLine||busy;
}
function updateBookingAccess(){
 form.hidden=!activeRoom?.requestable||!account;
 document.querySelector('#sign-in-required').hidden=!activeRoom?.requestable||Boolean(account);
}
function getRoute() {
  const hash = location.hash;
  if (hash === '#requests') return { name: 'requests' };
  if (hash === '#directory') return { name: 'directory' };
  if (!hash || hash === '#home') return { name: 'landing' };
  if (hash.startsWith('#book/')) {
    try {
      const room = rooms.get(decodeURIComponent(hash.slice(6)));
      if (room) return { name: 'booking', room };
    } catch {}
  }
  return { name: 'home', floor: activeFloor };
}
function markRoom(room) {
  if (lastRoom && lastRoom !== room) {
    lastRoom.classList.remove('is-selected');
    lastRoom.removeAttribute('aria-current');
  }
  lastRoom = room;
  lastRoom?.classList.add('is-selected');
  lastRoom?.setAttribute('aria-current', 'true');
}
function roomElement(id) {
  return home.querySelector(`[data-room-id="${CSS.escape(id)}"]`);
}
function drawPreview(room, anchor) {
  const content = document.querySelector('#room-preview-content');
  const caption = document.querySelector('#preview-caption');
  const photo = photos[room.id];
  if (typeof photo === 'string' && photo.startsWith('/room-photos/')) {
    const image = new Image();
    image.alt = `${room.name}${room.code ? ' · ' + room.code : ''}`;
    image.addEventListener('error', () => {
      if (image.parentElement === content) renderPlan();
    }, { once: true });
    image.src = photo;
    content.replaceChildren(image);
    caption.textContent = 'Classroom photo';
  } else renderPlan();

  function renderPlan() {
    const svg = anchor.closest('svg').cloneNode(true);
    svg.classList.remove('plan-drawing');
    svg.classList.add('room-plan-preview');
    svg.querySelectorAll('.room-label,.plaza-label,.stair-text').forEach(label=>label.removeAttribute('transform'));
    svg.querySelector('.plan-zones')?.remove();
    svg.setAttribute('aria-hidden', 'true');
    const selected = svg.querySelector(`[data-room-id="${CSS.escape(room.id)}"]`);
    const tag = selected.querySelector('.room-tag');
    const bounds = selected.querySelector('.room-footprint') ?? tag;
    const roomWidth = bounds.width.baseVal.value;
    const roomHeight = bounds.height.baseVal.value;
    const x = bounds.x.baseVal.value + roomWidth / 2;
    const y = bounds.y.baseVal.value + roomHeight / 2;
    const tagWidth = tag.width.baseVal.value;
    const tagHeight = tag.height.baseVal.value;
    const aspect = 1.36;
    const width = Math.max(224, roomWidth * 1.4, roomHeight * 1.4 * aspect, tagWidth + 32);
    const height = width / aspect;
    svg.setAttribute('viewBox', `${x - width / 2} ${y - height / 2} ${width} ${height}`);
    selected.querySelectorAll('.room-leader').forEach(leader=>leader.remove());
    tag.setAttribute('x', x - tagWidth / 2);
    tag.setAttribute('y', y - tagHeight / 2);
    const label = selected.querySelector('.room-text');
    label.setAttribute('x', x);
    label.setAttribute('y', y);
    for (const link of svg.querySelectorAll('a')) {
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', link.getAttribute('class'));
      while (link.firstChild) group.append(link.firstChild);
      link.replaceWith(group);
      if (link === selected) {
        group.classList.add('is-selected');
        svg.append(group);
      }
    }
    content.replaceChildren(svg);
    caption.textContent = 'Floor-plan preview · Room photo coming later';
  }
}
function showBooking(room,keepPreview=false) {
  const existingPreview=keepPreview&&activeRoom?.id===room.id?booking.dataset.preview:null;
  activeRoom = room;
  const anchor = roomElement(room.id);
  markRoom(anchor);
  document.querySelector('#booking-title').textContent = room.name;renderOccupancy();void refreshOccupancy();
  const contextBack=document.querySelector('#room-context-back');
  contextBack.href=bookingOrigin;contextBack.textContent=bookingOrigin==='#map'?'Back to campus map':'Back to classrooms';
  document.querySelector('#booking-floor').textContent = `FLOOR ${String(room.floor).padStart(2,'0')}`;
  document.querySelector('#room-summary').textContent = [room.code, `${room.floor}F`, room.type].filter(Boolean).join(' · ');
  document.querySelector('#booking-action-title').textContent = room.requestable ? 'Request this room' : 'Room information';
  document.querySelector('#room-unavailable').hidden = room.requestable;
  updateBookingAccess();
  const rule={...schoolRules.defaults,...schoolRules.rooms[room.id]};
  const pending=value=>value==null?'Awaiting school confirmation':escapeHtml(value);
  document.querySelector('#room-facts').innerHTML = `<p><strong>${escapeHtml(room.code??room.name)} · Floor ${room.floor}</strong></p><p>Room use: ${escapeHtml(room.name)} — project-owner information.</p><details class="rule-details"><summary>School rules · awaiting confirmation</summary><dl class="rule-facts"><div><dt>School eligibility</dt><dd>${pending(rule.eligibility)}</dd></div><div><dt>Capacity</dt><dd>${pending(rule.capacity)}</dd></div><div><dt>Available hours</dt><dd>${pending(rule.hours)}</dd></div><div><dt>Authorized reviewer</dt><dd>${pending(rule.reviewer)}</dd></div><div><dt>Confirmation source / date</dt><dd>${pending(rule.source)}${rule.confirmedAt?' · '+escapeHtml(rule.confirmedAt):''}</dd></div></dl></details><p class="note">${room.requestable?'Enabled for project prototype requests only.':'Navigation only in this prototype.'} Prototype approval does not grant school access.</p>`;
  document.querySelector('.booking-sheet').open = !room.requestable || bookingOrigin === '#directory';
  document.querySelector('#booking-prompt').textContent = room.requestable ? 'Choose a date and time' : 'Ask a teacher about access';
  form.reset();
  form.elements.date.min = today();
  error.textContent = '';
  retryKey=crypto.randomUUID();draftAttempted=false;
  if (room.requestable && account) {
    try {
      const draft = JSON.parse(localStorage.getItem(draftKey(room.id)) || 'null');
      if(draft){retryKey=draft.retryKey??retryKey;draftAttempted=Boolean(draft.attempted)}
      if (draft) for (const name of ['date','start','end','size','purpose']) form.elements[name].value = draft[name] ?? '';
    } catch { error.textContent = 'Saved draft could not be loaded.'; }
  }
  drawPreview(room, anchor);
  document.querySelector('#room-preview-content').dataset.roomId = room.id;
  let retry3D=false;try{retry3D=sessionStorage.getItem('campusbook.retry3DRoom')===room.id;sessionStorage.removeItem('campusbook.retry3DRoom')}catch{}
  setRoomPreview(retry3D||(existingPreview?existingPreview==='3d':bookingOrigin==='#map'));
}
function setRoomPreview(use3D){
 booking.dataset.preview=use3D?'3d':'simple';
 document.querySelector('.booking-sheet').open=!use3D;
 const toggle=document.querySelector('#toggle-room-3d');toggle.textContent=use3D?'Use simple view':'View 3D';toggle.setAttribute('aria-pressed',String(use3D));
 document.querySelector('#room-preview').hidden=!use3D;
 if(use3D)document.dispatchEvent(new Event('campusbook:scene-request'));
 document.dispatchEvent(new CustomEvent('campusbook:room',{detail:{id:activeRoom.id}}));
}
document.querySelector('#toggle-room-3d').addEventListener('click',()=>setRoomPreview(booking.dataset.preview!=='3d'));
function selectFloor(floor) {
  activeFloor = floor;
  document.querySelectorAll('.floor-plan').forEach(plan => { plan.hidden = plan.id !== `floor-${floor}`; });
}
function updateScreen(route, focus) {
  const previous = current;
  if (previous === 'home' && route.name !== 'home') mapScroll = scrollY;
  if(route.name==='booking' && previous!=='booking') bookingOrigin=history.state?.bookingOrigin??(previous==='home'?'#map':'#directory');
  current = route.name;
  document.body.dataset.screen = current;
  home.hidden = current !== 'home';
  start.hidden = current !== 'landing';
  directory.hidden = current !== 'directory';
  document.querySelector('.brand').setAttribute('aria-label',current==='landing'?'CampusBook':'Home');
  document.querySelector('#brand-label').textContent=current==='landing'?'CampusBook':'Home';
  booking.hidden = current !== 'booking';
  requests.hidden = current !== 'requests';
  if (current === 'booking') showBooking(route.room);
  if (current === 'home') {selectFloor(route.stair ? route.floor : activeFloor);document.dispatchEvent(new Event('campusbook:scene-request'));document.dispatchEvent(new Event('campusbook:map-visible'));}
  if (current === 'requests') { renderRequests();void refreshRequests(); }
  if (current === 'directory') {filterDirectory();void refreshOccupancy();}
  updateConnection();
  if (current !== 'home') scrollTo(0, 0);
  else if (route.stair) {
    const landing = document.querySelector(`#floor-${activeFloor} [data-stair-id="${route.stair}"]`);
    landing?.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (focus) landing?.focus({ preventScroll: true });
    try { sessionStorage.setItem('campusbook.activeFloor',String(activeFloor)); } catch {}
    const plan = document.querySelector(`#floor-${activeFloor}`);
    plan.classList.add('is-arriving');setTimeout(()=>plan.classList.remove('is-arriving'),800);
    document.dispatchEvent(new CustomEvent('campusbook:floor',{detail:{floor:activeFloor,stair:route.stair}}));
    document.querySelector('#floor-status').textContent = `${activeFloor === 1 ? 'First' : 'Second'} floor`;
    return;
  } else if (previous !== 'home') scrollTo(0, mapScroll);
  if (!focus) return;
  const target = current === 'booking' ? document.querySelector('#booking-title') :
    current === 'requests' ? document.querySelector('#requests-title') :
    current === 'landing' ? document.querySelector('#start-title') :
    current === 'directory' ? document.querySelector('#directory-title') :
    (previous === 'booking' && !lastRoom?.closest('.floor-plan')?.hidden ? lastRoom : document.querySelector('#home-title'));
  target?.focus({ preventScroll: true });
}
async function routeTo(hash, { push = true, focus = true, stairLink = null } = {}) {
  const match = stairLink?.getAttribute('href')?.match(/^#floor\/([12])\/([a-z-]+)$/);
  const authorized = current === 'home' && stairLink?.matches('.plan-stair') && stairLink.closest('.floor-plan')?.id === `floor-${activeFloor}` && match && Number(match[1]) === 3-activeFloor;

  if (push && hash !== location.hash) {
    history.replaceState({ ...history.state, campusFloor: activeFloor }, '', location.href);
    history.pushState({ campusFloor: activeFloor, ...(hash.startsWith('#book/')?{bookingOrigin:current==='home'?'#map':current==='directory'?'#directory':bookingOrigin}:{}) }, '', hash);
  }
  const route = authorized ? {name:'home',floor:Number(match[1]),stair:match[2]} : getRoute();
  const sameScreen = route.name === current && (current !== 'booking' || activeRoom?.id === route.room.id) && (current !== 'home' || !route.stair && route.floor === activeFloor);
  if (pendingHash === location.hash || (pendingHash === undefined && sameScreen)) return;
  document.body.classList.remove('approaching-room');
  document.dispatchEvent(new Event('campusbook:cancel-prepare'));
  const turn = ++navigation;
  transition?.skipTransition();
  transition = undefined;
  pendingHash = undefined;
  if (sameScreen) return;
  pendingHash = location.hash;
  const entering = (current === 'home' || current === 'directory') && route.name === 'booking';
  const leaving = current === 'booking' && route.name === 'home';
  if (entering) {
    const anchor = roomElement(route.room.id);
    markRoom(anchor);
    const origin = current==='directory' ? [...directory.querySelectorAll('a')].find(a=>a.getAttribute('href')===hash) : anchor.querySelector('.room-tag');
    const rect = (origin??anchor).getBoundingClientRect();
    document.documentElement.style.setProperty('--origin-x', `${rect.width ? rect.x + rect.width/2 : innerWidth/2}px`);
    document.documentElement.style.setProperty('--origin-y', `${rect.height ? rect.y + rect.height/2 : innerHeight/2}px`);
  }
  if (entering && current==='home' && !reducedMotion.matches) {
    const preparation={room:route.room,ready:Promise.resolve()};
    document.dispatchEvent(new CustomEvent('campusbook:prepare-room',{detail:preparation}));
    document.body.classList.add('approaching-room');
    await Promise.race([preparation.ready.catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1600))]);
    if(turn!==navigation)return;
    document.body.classList.remove('approaching-room');
  }
  if (authorized) {
    const rect=stairLink.getBoundingClientRect();
    document.documentElement.style.setProperty('--origin-x',`${rect.x+rect.width/2}px`);
    document.documentElement.style.setProperty('--origin-y',`${rect.y+rect.height/2}px`);
  }
  document.documentElement.dataset.move = authorized ? (route.floor > activeFloor ? 'upstairs' : 'downstairs') : entering && current==='home' ? 'into-room' : leaving ? 'out-of-room' : 'between';
  const update = () => {
    if (turn !== navigation) return;
    pendingHash = undefined;
    updateScreen(route, focus);
  };
  if (!reducedMotion.matches && document.startViewTransition && (authorized || (entering && current==='home') || leaving)) {
    transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).finally(() => { if (turn === navigation) transition = undefined; });
  } else update();
}
document.addEventListener('click', async event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && link.getAttribute('href') !== '#main' && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    const hash = link.getAttribute('href');
    const wasHome = current === 'home';
    routeTo(hash, { stairLink: link.matches('.plan-stair') ? link : null });
    if (hash === '#map' && wasHome && current === 'home' && !transition) scrollTo(0, 0);
    return;
  }
  if(event.target.closest('.google-start')){void beginGoogle(event.target.closest('.google-start'));return}
 if(event.target.closest('.refresh-availability')){void refreshOccupancy();return}
 if(event.target.closest('#sign-out,#home-sign-out')) {try{await api('logout',{method:'POST',body:{}});authEpoch++;account=null;sharedRecords=[];fresh=false;receipt='';occupancy=[];occupancyChecked=null;renderAccount();renderRequests();renderOccupancy();if(activeRoom)updateBookingAccess();routeTo('#home')}catch(e){sharedError=e.message;renderRequests()}return}
  if(event.target.closest('#refresh-requests')) {await refreshRequests();return}
  const button=event.target.closest('button[data-action]');if(!button||busy)return;
  const reason=button.closest('article').querySelector('[data-reason]')?.value??'';
  busy=true;button.disabled=true;receipt='';
  try {await api('requests/'+button.dataset.id,{method:'PATCH',body:{action:button.dataset.action,version:Number(button.dataset.version),reason}});receipt=button.dataset.action==='cancel'?'Your request was cancelled.':'Decision saved to the shared prototype.';await refreshRequests();await refreshOccupancy()}
  catch(e){sharedError=e.message;renderRequests()}finally{busy=false}
});
window.addEventListener('popstate', () => routeTo(location.hash, { push:false }));
window.addEventListener('hashchange', () => routeTo(location.hash, { push:false }));
function saveDraft(){
 if(!activeRoom?.requestable||!account)return;
 try{localStorage.setItem(draftKey(activeRoom.id),JSON.stringify({...Object.fromEntries(new FormData(form)),retryKey,attempted:draftAttempted}))}catch{error.textContent='This device could not save the draft.'}
}
form.addEventListener('input',()=>{if(!draftAttempted)retryKey=crypto.randomUUID();saveDraft()});
document.querySelector('#reset-draft').addEventListener('click',()=>{form.reset();retryKey=crypto.randomUUID();draftAttempted=false;preparedRequest=null;saveDraft();error.textContent='New draft. Earlier shared requests are unchanged.'});
document.querySelector('#account-panel').addEventListener('submit',async event=>{
 if(event.target.id!=='account-form')return;event.preventDefault();if(authBusy)return;authBusy=true;
 const fields=Object.fromEntries(new FormData(event.target)),action=event.submitter?.value==='register'?'register':'login';
 try{account=(await api(action,{method:'POST',body:fields})).user;authEpoch++;sharedRecords=[];receipt='Signed in. Select a room to send a prototype request.';renderAccount();await refreshRequests()}
 catch(e){document.querySelector('#auth-error').textContent=e.message}finally{authBusy=false}
});
form.addEventListener('submit',event=>{
 event.preventDefault();if(busy||!activeRoom?.requestable||!account)return;error.textContent='';
 if(!navigator.onLine){saveDraft();error.textContent='Not submitted — offline. Your draft is retained.';return}
 const fields=Object.fromEntries(new FormData(form));
 if(fields.date<today()||fields.end<=fields.start||!fields.purpose.trim()){error.textContent='Choose a current or future date, an end after the start, and a purpose.';return}
 preparedRequest={...fields,size:Number(fields.size),room:activeRoom.id};saveDraft();
 document.querySelector('#confirmation-details').innerHTML=`<dl><dt>Space</dt><dd>${escapeHtml(activeRoom.name)} · ${escapeHtml(activeRoom.code??'')} · Floor ${activeRoom.floor}</dd><dt>When (Taipei)</dt><dd>${escapeHtml(fields.date)} · ${escapeHtml(fields.start)}–${escapeHtml(fields.end)}</dd><dt>Group</dt><dd>${escapeHtml(fields.size)} people — room capacity unconfirmed</dd><dt>Purpose</dt><dd>${escapeHtml(fields.purpose)}</dd></dl>`;
 document.querySelector('#request-confirmation').showModal();
});
document.querySelector('#confirm-request').addEventListener('click',async()=>{
 if(busy||!preparedRequest||!account)return;
 const payload={...preparedRequest},draftRoom=payload.room,sendingKey=retryKey,senderId=account.id,savedDraftKey=draftKey(payload.room);
 busy=true;receipt='';draftAttempted=true;saveDraft();updateConnection();
 try{const data=await api('requests',{method:'POST',body:payload,retry:sendingKey});
  try{localStorage.removeItem(savedDraftKey)}catch{}
  if(account?.id!==senderId)return;
  receipt=`Request ${data.request.id.slice(0,8)} saved to shared records. Status: ${statuses[data.request.status]}. ${data.request.status==='pending'?'Time held pending review; this is not permission to enter.':'This is a project prototype outcome.'}`;
  document.querySelector('#request-confirmation').close();preparedRequest=null;await refreshRequests();await refreshOccupancy();routeTo('#requests');
 }catch(e){document.querySelector('#request-confirmation').close();error.textContent=e.message}
 finally{busy=false;updateConnection()}
});
for(const event of ['online','offline'])window.addEventListener(event,()=>{updateConnection();if(navigator.onLine){if(account)void refreshRequests();else void restoreAccount()}});
setInterval(()=>{if(account&&current==='requests'&&!document.hidden&&!busy&&!document.activeElement?.matches('input,textarea'))void refreshRequests()},15000);
let install;
const installButton = document.querySelector('#install');
const installHelp = document.querySelector('#install-help');
installButton.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); install = event; });
installButton.addEventListener('click', async () => {
  if (!install) { installHelp.showModal(); return; }
  const prompt = install; install = undefined;
  try { await prompt.prompt(); } catch { installHelp.showModal(); }
});
window.addEventListener('appinstalled', () => { installButton.hidden = true; install = undefined; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error);
function filterDirectory(){
 const term=document.querySelector('#room-search').value.trim().toLowerCase();
 const floor=document.querySelector('#directory-floor').value;
 const only=document.querySelector('#requestable-only').checked;
 let count=0;
 directory.querySelectorAll('.directory-room').forEach(card=>{const visible=(!term||card.dataset.search.includes(term))&&(floor==='all'||card.dataset.floor===floor)&&(!only||card.dataset.requestable==='true');card.hidden=!visible;if(visible)count++});
 document.querySelector('#directory-count').textContent=`${count} ${count===1?'room':'rooms'}`;
 document.querySelector('#directory-empty').hidden=count!==0;
}
for(const id of ['room-search','directory-floor','requestable-only'])document.querySelector('#'+id).addEventListener('input',filterDirectory);
document.querySelector('#clear-room-filters').addEventListener('click',()=>{document.querySelector('#room-search').value='';document.querySelector('#directory-floor').value='all';document.querySelector('#requestable-only').checked=false;filterDirectory();document.querySelector('#room-search').focus()});
renderAccount();renderRequests();
updateScreen(getRoute(), false);
void api('auth/config').then(config=>{schoolAuth=config;return restoreAccount()}).catch(()=>{renderAccount()});

setInterval(()=>{if(account&&!document.hidden&&['directory','booking','home'].includes(current))void refreshOccupancy()},15000);
