import rooms from './rooms.json';
import {
  AmbientLight, Box3, Color, DirectionalLight, Group, OrthographicCamera,
  Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createCampusScene(viewport, selectRoom) {
  const root = viewport.querySelector('#map-canvas');
  const pins = viewport.querySelector('#map-pins');
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  root.append(renderer.domElement);
  const scene = new Scene();
  scene.background = new Color('#172637');
  const camera = new OrthographicCamera(-60, 60, 42, -42, 0.1, 420);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.minZoom = .7;
  controls.maxZoom = 3.2;
  controls.minPolarAngle = .13;
  controls.maxPolarAngle = 1.12;
  scene.add(new AmbientLight(0xffffff, 2.15));
  const light = new DirectionalLight(0xfff4e4, 2.3);
  light.position.set(-70, 90, 45);
  scene.add(light);
  const models = new Map();
  const group = new Group();
  scene.add(group);
  const loader = new GLTFLoader();
  const ray = new Raycaster();
  let targets = [];
  let current = 0;
  let pending = 0;
  let active = false;
  let frame = 0;
  let cameraMotion;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const up = new Vector3(0, 1, 0);

  function render(now) {
    frame = 0;
    if (!active) return;
    if (cameraMotion) {
      const m = cameraMotion;
      const t = Math.min(1, (now - m.started) / 270);
      const ease = 1 - (1-t)**3;
      camera.position.lerpVectors(m.fromPosition, m.position, ease);
      controls.target.lerpVectors(m.fromTarget, m.target, ease);
      camera.zoom = m.fromZoom + (m.zoom - m.fromZoom) * ease;
      camera.updateProjectionMatrix();
      controls.update();
      if (t === 1) cameraMotion = undefined;
      else queue();
    }
    renderer.render(scene, camera);
    const width = viewport.clientWidth, height = viewport.clientHeight;
    const placed = [];
    const positions = targets.map(t => ({label:t.label, point:t.anchor.clone().project(camera)}))
      .sort((a,b) => b.point.y-a.point.y);
    for (const { point, label } of positions) {
      label.hidden = Math.abs(point.x) > .98 || Math.abs(point.y) > .98;
      if (label.hidden) continue;
      const x = Math.max(28, Math.min(width-28, (point.x*.5+.5)*width));
      let y = Math.max(18, Math.min(height-42, (-point.y*.5+.5)*height));
      if(!label.classList.contains('map-dot')){
      while (placed.some(p => Math.abs(p.x-x)<60 && Math.abs(p.y-y)<34)) y += 34;
      if (y > height-42) {
        y = Math.max(18, Math.min(height-42, (-point.y*.5+.5)*height));
        while (y > 18 && placed.some(p => Math.abs(p.x-x)<60 && Math.abs(p.y-y)<34)) y -= 34;
        y = Math.max(18,y);
      }
      placed.push({x,y});
      }
      label.style.left = `${x}px`;
      label.style.top = `${y}px`;
    }
  }
  function queue() {
    if (active && !frame) frame = requestAnimationFrame(render);
  }
  function resize() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h) return;
    const span = Math.max(68, 112 * h / w);
    camera.left = -span * w / h / 2;
    camera.right = -camera.left;
    camera.top = span / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    queue();
  }
  function reset() {
    cameraMotion = undefined;
    camera.position.set(29, 92, 76);
    camera.zoom = 1;
    controls.target.set(0, 0, 0);
    camera.updateProjectionMatrix();
    controls.update();
    queue();
  }
  controls.addEventListener('change', queue);
  controls.addEventListener('start', () => { cameraMotion = undefined; });
  new ResizeObserver(resize).observe(viewport);
  reset();

  let start;
  renderer.domElement.addEventListener('pointerdown', e => { start = e.isPrimary ? [e.clientX, e.clientY] : undefined; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!start || Math.hypot(e.clientX-start[0], e.clientY-start[1]) > 6) return;
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new Vector2(2*(e.clientX-box.left)/box.width-1, 1-2*(e.clientY-box.top)/box.height), camera);
    const hit = ray.intersectObjects(targets.map(t => t.mesh), false)[0];
    if (hit) selectRoom(hit.object.userData.roomId);
  });

  return {
    reset,
    focusRoom(id) {
      const room = targets.find(t => t.mesh.userData.roomId === id);
      if (!room) return;
      const position = camera.position.clone().sub(controls.target).add(room.anchor);
      if (!reduced.matches && active) {
        cameraMotion = {fromPosition:camera.position.clone(),position,fromTarget:controls.target.clone(),
          target:room.anchor.clone(),fromZoom:camera.zoom,zoom:1.65,started:performance.now()};
      } else {
        cameraMotion = undefined;
        controls.target.copy(room.anchor);
        camera.position.copy(position);
        camera.zoom = 1.65;
        camera.updateProjectionMatrix();
        controls.update();
      }
      queue();
    },
    zoom(factor) {
      cameraMotion = undefined;
      camera.zoom = Math.max(controls.minZoom, Math.min(controls.maxZoom, camera.zoom * factor));
      camera.updateProjectionMatrix();
      queue();
    },
    rotate(angle) {
      cameraMotion = undefined;
      camera.position.sub(controls.target).applyAxisAngle(up, angle).add(controls.target);
      controls.update();
      queue();
    },
    setActive(value) { active = value; if(value){resize();queue();} },
    highlight(id) {
      for (const t of targets) {
        const chosen = t.mesh.userData.roomId === id;
        t.mesh.material.emissive.set(chosen ? '#285e86' : '#000');
        t.mesh.material.emissiveIntensity = chosen ? .55 : 0;
        t.label.setAttribute('aria-pressed', String(chosen));
      }
      queue();
    },
    async showFloor(floor) {
      const id = ++pending;
      if (current === floor) return true;
      group.clear(); pins.replaceChildren(); targets = []; current = 0; queue();
      let model = models.get(floor);
      if (!model) {
        const data = await loader.loadAsync(`./models/pas-floor-${floor}.glb`);
        model = data.scene;
        model.traverse(node => { if(node.isMesh && node.userData.roomId) node.material = node.material.clone(); });
        models.set(floor, model);
      }
      if (id !== pending) return false;
      group.add(model);
      group.updateMatrixWorld(true);
      model.traverse(mesh => {
        if (!mesh.isMesh || !mesh.userData.roomId) return;
        const id = mesh.userData.roomId;
        const anchor = new Box3().setFromObject(mesh).getCenter(new Vector3());
        anchor.y += 1.25;
        const label = document.createElement('button');
        label.type = 'button';
        const room = rooms.find(r => r.id === id);
        label.className = room?.requestable ? 'map-pin' : 'map-pin map-dot';
        label.dataset.pinRoom = id;
        if (!room?.requestable) label.tabIndex = -1;
        label.setAttribute('aria-label', `Select room ${room?.code ?? room?.name ?? id}`);
        label.title = [room?.name, room?.code].filter(Boolean).join(' · ');
        label.setAttribute('aria-pressed', 'false');
        label.textContent = room?.requestable ? room.code : '';
        label.addEventListener('click', () => selectRoom(id));
        pins.append(label);
        targets.push({ mesh, anchor, label });
      });
      if (!targets.length) throw new Error('Model has no selectable rooms');
      current = floor;
      reset();
      return true;
    },
  };
}
