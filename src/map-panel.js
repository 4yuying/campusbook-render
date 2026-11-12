import rooms from './rooms.json';

export function mountMap() {
  const panel = document.querySelector('#map');
  const viewport = document.querySelector('#map-viewport');
  const status = document.querySelector('#map-status');
  const details = document.querySelector('#map-room-details');
  const request = document.querySelector('#map-request');
  const reset = document.querySelector('#map-reset');
  const controls = [...panel.querySelectorAll('.camera-controls button')];
  const guide = document.querySelector('#map-guide');
  const search = document.querySelector('#map-room-search');
  let floor = 1;
  let selected = '';
  let scene;
  let boot;
  let version = 0;

  function selectRoom(id) {
    const room = rooms.find(r => r.id === id && r.floor === floor);
    if (!room) return;
    selected = room.id;
    const title = document.createElement('h2');
    title.textContent = room.name;
    const summary = document.createElement('p');
    summary.className = 'muted';
    summary.textContent = [room.code, `Floor ${room.floor}`, room.requestable ? 'Capacity unconfirmed' : 'Map listing only'].filter(Boolean).join(' · ');
    details.replaceChildren(title, summary);
    request.hidden = !room.requestable;
    request.dataset.room = room.id;
    for (const b of panel.querySelectorAll('[data-map-room], [data-pin-room]')) {
      b.setAttribute('aria-pressed', String((b.dataset.mapRoom || b.dataset.pinRoom) === selected));
    }
    scene?.highlight(id);
    scene?.focusRoom(id);
    for(const button of document.querySelectorAll('[data-show-room]'))button.setAttribute('aria-pressed',String(button.dataset.showRoom===id));
  }

  async function displayFloor() {
    const update = ++version;
    status.hidden = false;
    status.textContent = 'Loading campus model…';
    controls.forEach(button => { button.disabled = true; });
    guide.hidden = true;
    try {
      boot ||= import('./map-scene.js').then(({ createCampusScene }) => createCampusScene(viewport, selectRoom));
      scene = await boot;
      if (update !== version) return;
      const shown = await scene.showFloor(floor);
      if (!shown || update !== version) return;
      scene.highlight(selected);
      if(selected)scene.focusRoom(selected);
      scene.setActive(true);
      status.hidden = true;
      guide.hidden = false;
      controls.forEach(button => { button.disabled = false; });
    } catch {
      if (update !== version) return;
      boot = scene ? boot : undefined;
      status.textContent = 'The 3D model is unavailable. You can still choose a room from the list.';
    }
  }

  function filterRooms() {
    const term=search.value.trim().toLowerCase();
    let count=0;
    for (const button of panel.querySelectorAll('[data-map-room]')) {
      button.hidden = Number(button.dataset.mapRoomFloor) !== floor || !button.dataset.mapSearch.includes(term);
      if(!button.hidden)count++;
    }
    document.querySelector('#map-empty').hidden=count!==0;
  }
  search.addEventListener('input',filterRooms);
  document.querySelector('#clear-map-search').addEventListener('click',()=>{search.value='';filterRooms();search.focus();});

  function changeFloor(next) {
    if (next === floor) return;
    floor = next;
    panel.querySelector('.segmented').style.setProperty('--active-index',String(floor-1));
    selected = '';
    for(const button of document.querySelectorAll('[data-show-room]'))button.setAttribute('aria-pressed','false');
    request.hidden = true;
    delete request.dataset.room;
    details.innerHTML = '<h2>Select a room</h2><p class="muted">Tap a colored room or use the list below.</p>';
    for (const button of panel.querySelectorAll('[data-map-floor]')) button.setAttribute('aria-pressed', String(Number(button.dataset.mapFloor) === floor));
    search.value='';
    filterRooms();
    for (const button of panel.querySelectorAll('[data-map-room]')) button.setAttribute('aria-pressed','false');
    displayFloor();
  }

  panel.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.mapFloor) changeFloor(Number(button.dataset.mapFloor));
    if (button.dataset.mapRoom) selectRoom(button.dataset.mapRoom);
  });
  reset.addEventListener('click', () => scene?.reset());
  for (const [id, action, delta] of [
    ['zoom-in','zoom',1.22], ['zoom-out','zoom',1/1.22],
    ['rotate-left','rotate',.24], ['rotate-right','rotate',-.24],
  ]) {
    document.querySelector('#map-'+id).addEventListener('click', () => scene?.[action](delta));
  }
  document.querySelector('#rooms').addEventListener('click', e => {
    const id = e.target.closest('[data-show-room]')?.dataset.showRoom;
    const room = rooms.find(r => r.id === id);
    if (!room) return;
    changeFloor(room.floor);
    selectRoom(id);
    if (location.hash !== '#map') location.hash = 'map';
    else panel.scrollIntoView();
    panel.querySelector('#map-heading').focus({preventScroll:true});
  });
  window.addEventListener('online', () => { if (!status.hidden) displayFloor(); });
  displayFloor();
}
