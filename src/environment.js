import {
  ACESFilmicToneMapping, AmbientLight, HemisphereLight, PointLight, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight,
  Group, Mesh, MeshStandardMaterial, OrthographicCamera, PCFSoftShadowMap,
  PerspectiveCamera, RepeatWrapping, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import rooms from './rooms.json';
import { buildStairwell, cutFloor, shaftBounds } from './stair-geometry.js';
import { furnishRoom, roomKind } from './room-furnishings.js';
import { buildRoomOpenings, roomView } from './room-views.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const palette = { wall: '#e6e3da', edge: '#fbfaf3', wood: '#bca17c', navy: '#394a5a', metal: '#a6aaa5', paper: '#edece5', green: '#667c59' };

function makeWorld() {
  const scene = new Scene();
  const materials = new Map();
  const geometries = new Map();
  const textures = [];
  function material(color, roughness = .72) {
    if (!materials.has(color)) {
      const value = new MeshStandardMaterial({ color, roughness });
      const timber=[palette.wood,'#c5b292','#cfbd9e','#c7b392','#d4c3a5','#cbbb9c'].includes(color);
      if ([palette.metal,'#8e9c96','#667d69'].includes(color)) {value.metalness=.22;value.roughness=.48}
      if (color === palette.navy || timber) {
        const fabric = color === palette.navy;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        const pixels = context.createImageData(128, 128);
        for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
          const offset = (y * 128 + x) * 4;
          const noise = ((x * 73 + y * 139 + x * y * 7) % 31) / 31;
          const shade = fabric ? 198 + noise * 35 + (x % 3 === 0 ? 20 : 0) : 223 + Math.sin(y * .19 + Math.sin(x * .03) * 2) * 15 + noise * 10;
          pixels.data.set([shade, shade, shade, 255], offset);
        }
        context.putImageData(pixels, 0, 0);
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        texture.wrapS = texture.wrapT = RepeatWrapping;
        texture.repeat.set(fabric ? 3 : 1, fabric ? 3 : 1);
        textures.push(texture);
        value.map = texture;
        value.bumpMap = texture;
        value.bumpScale = fabric ? .009 : .003;
      }
      materials.set(color, value);
    }
    return materials.get(color);
  }
  function block(parent, x, y, z, w, h, d, color, rounded = false) {
    const key = rounded ? 'rounded' : 'box';
    if (!geometries.has(key)) geometries.set(key, rounded ? new RoundedBoxGeometry(1, 1, 1, 2, .08) : new BoxGeometry(1, 1, 1));
    const mesh = new Mesh(geometries.get(key), material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function plant(parent, x, z, scale = 1) {
    if (!geometries.has('pot')) geometries.set('pot', new CylinderGeometry(.34, .25, .55, 12));
    if (!geometries.has('leaf')) geometries.set('leaf', new SphereGeometry(.45, 10, 8));
    const pot = new Mesh(geometries.get('pot'), material('#c8b9a2'));
    pot.position.set(x, .28 * scale, z);
    pot.scale.setScalar(scale);
    parent.add(pot);
    for (let i = 0; i < 4; i++) {
      const leaf = new Mesh(geometries.get('leaf'), material(i % 2 ? '#7d926c' : palette.green));
      leaf.position.set(x + Math.cos(i * 2) * .17 * scale, (.8 + i * .09) * scale, z + Math.sin(i * 2) * .17 * scale);
      leaf.scale.set(.7 * scale, (1.1 + i * .12) * scale, .65 * scale);
      leaf.castShadow = true;
      parent.add(leaf);
    }
  }
  function chair(parent, x, z, size = 1, turn = 0) {
    const group = new Group();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.scale.setScalar(size);
    parent.add(group);
    block(group, 0, .46, 0, .56, .13, .54, palette.navy, true);
    block(group, 0, .85, .23, .56, .68, .11, palette.navy, true);
    for (const dx of [-.21, .21]) for (const dz of [-.19, .19]) block(group, dx, .22, dz, .035, .44, .035, palette.metal);
  }
  function desk(parent, x, z, w = 1.15, d = .65, size = 1) {
    const group = new Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(size);
    parent.add(group);
    block(group, 0, .76, 0, w, .08, d, palette.wood, true);
    for (const dx of [-w / 2 + .09, w / 2 - .09]) for (const dz of [-d / 2 + .08, d / 2 - .08]) block(group, dx, .37, dz, .04, .74, .04, palette.metal);
    block(group, -.13, .81, -.02, .25, .015, .31, palette.paper);
  }
  function woodFloor(parent, x, z, w, d, scale = 1) {
    block(parent, x, -.08, z, w, .16, d, '#c5b292');
    const count = Math.ceil(w / (.45 * scale));
    const colors = ['#cfbd9e', '#c7b392', '#d4c3a5', '#cbbb9c'];
    for (let i = 0; i < count; i++) {
      const width = Math.min(.45 * scale, w - i * .45 * scale);
      block(parent, x - w / 2 + i * .45 * scale + width / 2, .006, z, Math.max(.01, width - .009 * scale), .012, d, colors[i % colors.length]);
    }
  }
  function cylinder(parent, x, y, z, radius, height, color) {
    if (!geometries.has('cylinder')) geometries.set('cylinder', new CylinderGeometry(.5, .5, 1, 16));
    const mesh = new Mesh(geometries.get('cylinder'), material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(radius * 2, height, radius * 2);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function sphere(parent, x, y, z, radius, color) {
    if (!geometries.has('sphere')) geometries.set('sphere', new SphereGeometry(.5, 12, 8));
    const mesh = new Mesh(geometries.get('sphere'), material(color));
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(radius * 2);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function dispose() {
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(value => value.dispose());
    textures.forEach(texture => texture.dispose());
    scene.clear();
  }
  scene.add(new AmbientLight('#e8eada', .95));
  scene.add(new HemisphereLight('#f1f2e3','#7e9681',1.45));
  const sun = new DirectionalLight('#fff3d9', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .04;
  scene.add(sun);
  return { scene, sun, block, chair, desk, plant, woodFloor, cylinder, sphere, material, textures, dispose };
}

function makeRenderer() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  return renderer;
}

function createEnvironment(build) {
  const world = makeWorld();
  let renderer;
  try {
    renderer = makeRenderer();
    return build(world, renderer);
  } catch (error) {
    renderer?.domElement.remove();
    renderer?.dispose();
    renderer?.forceContextLoss();
    world.dispose();
    throw error;
  }
}

function disposeModel(model) {
  const geometries = new Set(), materials = new Set();
  model.traverse(node => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  model.removeFromParent();
}

const rectangle = element => Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, Number(element.getAttribute(key))]));

function makeFloor(plan) {
  return createEnvironment((world, renderer) => {
    const { scene, sun, block, plant, woodFloor } = world;
    const viewport = plan.querySelector('.plan-scroll');
    const drawing = viewport.querySelector('svg');
    const camera = new OrthographicCamera(-430, 430, 665, -665, .1, 3000);
    camera.up.set(0, 0, -1);
    camera.position.set(430, 1800, 665);
    camera.lookAt(430, 0, 665);
    sun.position.set(-250, 900, 0);
    sun.target.position.set(430, 0, 665);
    scene.add(sun.target);
    Object.assign(sun.shadow.camera, { left: -850, right: 850, top: 1000, bottom: -1000, far: 2200 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 1;
    const slabs = new Group();
    scene.add(slabs);
    const holes = plan.id === 'floor-2' ? [...drawing.querySelectorAll('.plan-stair')].map(element => shaftBounds({x:Number(element.dataset.x),y:Number(element.dataset.y),angle:Number(element.dataset.angle)})) : [];
    for (const element of drawing.querySelectorAll('.plan-slabs rect')) {
      for(const r of cutFloor(rectangle(element),holes)) block(slabs, r.x + r.width / 2, -3, r.y + r.height / 2, r.width, 6, r.height, '#d9d7cb');
    }
    for (const stair of drawing.querySelectorAll('.plan-stair')) {
      const group = new Group();
      group.position.set(Number(stair.dataset.x),0,Number(stair.dataset.y));
      group.rotation.y = -Number(stair.dataset.angle)*Math.PI/180;
      scene.add(group);
      buildStairwell(world,group,Number(stair.dataset.floor));
    }
    const anchors = [...drawing.querySelectorAll('.plan-room')];
    for (const [index, element] of [...drawing.querySelectorAll('.plan-context rect, .room-footprint')].entries()) {
      const r = rectangle(element);
      const x = r.x + r.width / 2, z = r.y + r.height / 2;
      const w = r.width - 5, d = r.height - 5;
      const ids = element.dataset.spaceIds?.split('|') ?? [element.closest('a')?.dataset.roomId];
      const occupants = rooms.filter(room => ids.includes(room.id));
      const room = occupants[0] ?? { name: 'Classroom' };
      const kind = roomKind(room);
      if (['bathroom','accessible-bathroom','clinic','mechanical','utility','recycling','entrance','robotics','storage','science-storage','physics','chemistry','biology','plastic-workshop','elementary-plaza'].includes(kind)) {
        block(scene, x, .02, z, w, .04, d, kind === 'entrance' ? '#c1bea7' : '#b7c5b7');
      } else woodFloor(scene, x, z, w, d, 25);
      block(scene, x, 5, z - d / 2, w, 10, 3, palette.wall);
      block(scene, x, 5, z + d / 2, w, 10, 3, palette.wall);
      block(scene, x - w / 2, 5, z, 3, 10, d, palette.edge);
      // A gap in the right-hand cutaway wall keeps each room readable.
      const side = Math.max(0, (d - 17) / 2);
      block(scene, x + w / 2, 5, z - d / 2 + side / 2, 3, 10, side, palette.edge);
      block(scene, x + w / 2, 5, z + d / 2 - side / 2, 3, 10, side, palette.edge);
      const furniture = new Group();
      furniture.position.set(x, 0, z);
      furniture.scale.set(Math.max(1, w-9)/9, Math.min(w/9,d/11), Math.max(1,d-9)/11);
      scene.add(furniture);
      if (occupants.length && occupants.every(occupant => roomKind(occupant) === kind)) furnishRoom(world, furniture, room, true);
      if (occupants.length && occupants.every(occupant => roomView(occupant).mapFacing === roomView(room).mapFacing)) {
        const opening = roomView(room);
        if (opening.side && opening.view !== 'corridor') {
          const edge = opening.mapFacing;
          const vertical = edge === 'plan-left' || edge === 'plan-right';
          const wx = vertical ? x+(edge === 'plan-left' ? -w/2 : w/2) : x;
          const wz = vertical ? z : z+(edge === 'plan-up' ? -d/2 : d/2);
          block(scene,wx,6,wz,vertical ? 3.3 : w*.65,4,vertical ? d*.65 : 3.3,'#88a9a5');
        }
      }
      if (w > 65 && d > 55) plant(scene, x + w / 2 - 11, z - d / 2 + 12, 10);
      if (index % 2 === 0) block(scene, x, .35, z - d / 2 + 7, w * .65, .3, 9, '#eee2bc');
    }
    for (const anchor of anchors) {
      if (!anchor.querySelector('.room-footprint')) continue;
      anchor.classList.add('furnished-room');
    }
    const canvas = renderer.domElement;
    canvas.className = 'floor-environment';
    viewport.prepend(canvas);
    function render() {
      if (!viewport.clientWidth || !viewport.clientHeight || renderer.getContext().isContextLost()) return;
      renderer.setSize(drawing.clientWidth, drawing.clientHeight, false);
      renderer.render(scene, camera);
      viewport.classList.add('environment-ready');
    }
    const highlight=block(scene,0,.45,0,1,.15,1,'#dfb76c');
    const highlightMaterial=new MeshStandardMaterial({color:'#f0cb81',emissive:'#c5a264',emissiveIntensity:.4,transparent:true,opacity:.2,depthWrite:false,roughness:.7});
    highlight.material=highlightMaterial;highlight.visible=false;
    const hoverLight=new PointLight('#ffe2a3',90,160,1);
    hoverLight.visible=false;scene.add(hoverLight);
    let highlightFrame=0,hovered;
    const queueHighlight=()=>{if(!highlightFrame)highlightFrame=requestAnimationFrame(()=>{highlightFrame=0;render()})};
    function showHighlight(event) {
      const target=event.target.closest?.('.plan-room,.plan-stair');
      if(!target||!drawing.contains(target)||plan.hidden){clearHighlight();return;}
      if(hovered!==target){hovered?.classList.remove('is-hovered');hovered=target;hovered.classList.add('is-hovered')}
      let x,z,w,d;
      if(target.matches('.plan-stair')){x=+target.dataset.x;z=+target.dataset.y;w=72;d=68}
      else {
        const footprint=target.querySelector('.room-footprint');
        if(footprint){const r=rectangle(footprint);x=r.x+r.width/2;z=r.y+r.height/2;w=r.width-4;d=r.height-4}
        else {const r=rooms.find(room=>room.id===target.dataset.roomId);x=915-r.point[1];z=r.point[0]-10;w=45;d=32}
      }
      highlight.position.set(x,.45,z);highlight.scale.set(w,.15,d);highlight.visible=true;
      hoverLight.position.set(x,45,z);hoverLight.visible=true;
      queueHighlight();
    }
    function clearHighlight(event) {
      if(event?.relatedTarget&&drawing.contains(event.relatedTarget))return;
      hovered?.classList.remove('is-hovered');hovered=undefined;
      highlight.visible=hoverLight.visible=false;queueHighlight();
    }
    drawing.addEventListener('pointerover',showHighlight);
    drawing.addEventListener('pointerleave',clearHighlight);
    drawing.addEventListener('focusin',showHighlight);
    drawing.addEventListener('focusout',clearHighlight);
    drawing.addEventListener('pointerdown',showHighlight);
    const releaseHighlight=event=>{if(event.pointerType==='touch')clearHighlight()};
    drawing.addEventListener('pointerup',releaseHighlight);
    document.addEventListener('campusbook:floor',clearHighlight);
    const observer = new ResizeObserver(render);
    observer.observe(viewport);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      viewport.classList.remove('environment-ready');
    });
    canvas.addEventListener('webglcontextrestored', render);
    let alive = true;
    let envelope;
    const floor = Number(plan.id.slice(-1));
    plan.dataset.building = 'loading';
    const buildingSource = plan.dataset.buildingSrc ?? `./models/building-shell-${floor}.glb`;
    new GLTFLoader().load(new URL(buildingSource, document.baseURI).href, gltf => {
      if (!alive || !canvas.isConnected) { disposeModel(gltf.scene); return; }
      envelope = gltf.scene;
      envelope.traverse(node => { if (node.isMesh) node.castShadow = node.receiveShadow = true; });
      scene.add(envelope);
      slabs.visible = false;
      plan.dataset.building = 'ready';
      viewport.classList.add('building-ready');
      render();
    }, undefined, () => { if (alive) plan.dataset.building = 'fallback'; });
    render();
    return () => {
      alive = false;
      observer.disconnect();
      cancelAnimationFrame(highlightFrame);highlightMaterial.dispose();
      drawing.removeEventListener('pointerover',showHighlight);drawing.removeEventListener('pointerleave',clearHighlight);
      drawing.removeEventListener('focusin',showHighlight);drawing.removeEventListener('focusout',clearHighlight);
      drawing.removeEventListener('pointerdown',showHighlight);drawing.removeEventListener('pointerup',releaseHighlight);
      document.removeEventListener('campusbook:floor',clearHighlight);
      if (envelope) disposeModel(envelope);
      canvas.remove(); renderer.dispose(); renderer.forceContextLoss(); world.dispose();
    };
  });
}

function makeInterior(content, room) {
  return createEnvironment((world, renderer) => {
    const { scene, sun, block, plant, woodFloor, textures, material } = world;
    const kind = roomKind(room);
    const camera = new PerspectiveCamera(63, 1, .05, 100);
    scene.background = new Color('#b2cad7');
    sun.position.set(15, 6, -4);
    sun.intensity = 4.2;
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 40 });
    sun.shadow.camera.updateProjectionMatrix();
    const roomGroup = new Group();
    scene.add(roomGroup);
    if (['bathroom','accessible-bathroom','clinic','mechanical','utility','recycling','entrance','robotics','storage','science-storage','physics','chemistry','biology','plastic-workshop','elementary-plaza'].includes(kind)) {
      block(roomGroup, 0, -.07, 0, 9, .14, 11, kind === 'entrance' ? '#c1bea7' : '#b7c5b7');
    } else if (kind === 'elementary-plaza') block(roomGroup,0,-.07,0,9,.14,11,'#d5d7bf');
    else woodFloor(roomGroup, 0, 0, 9, 11);
    if (kind !== 'elementary-plaza') block(roomGroup, 0, 3.35, 0, 9, .13, 11, '#e8e5dc');
    const windowPolicy = buildRoomOpenings(world, roomGroup, room);
    const lightAngle = {right:0,left:Math.PI,back:Math.PI/2,front:-Math.PI/2}[windowPolicy.side] ?? 0;
    sun.position.set(15*Math.cos(lightAngle)-4*Math.sin(lightAngle),6,-15*Math.sin(lightAngle)-4*Math.cos(lightAngle));
    if (['lecture','robotics','exam','classroom','large-classroom','elementary','physics','chemistry','biology','computer'].includes(kind)) {
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 256;
      const context = canvas.getContext('2d');
      context.fillStyle = '#4e635f'; context.fillRect(0, 0, 640, 256);
      context.fillStyle = '#f4f1e5'; context.font = '500 28px system-ui';
      context.fillText(room.name, 38, 110);
      context.font = '17px system-ui'; context.fillStyle = '#b4c9bc';
      context.fillText('PACIFIC AMERICAN SCHOOL', 38, 150);
      const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; textures.push(texture);
      const boardMaterial = material('#ffffff'); boardMaterial.map = texture;
      const board = block(roomGroup, -.5, 1.9, -5.36, 3.9, 1.55, .08, palette.green);
      board.material = boardMaterial;
    }
    furnishRoom(world, roomGroup, room);
    if (kind === 'large-classroom') roomGroup.scale.set(1.35,1,1.16);
    plant(roomGroup, 3.8, -4.6, 1.15);
    block(roomGroup, -4.32, 2.72, -1.2, .035, .05, 7.4, '#fff0cd');
    const lightStrip = material('#fff0cd'); lightStrip.emissive.set('#ffdb9e'); lightStrip.emissiveIntensity = .55;
    const view = renderer.domElement;
    view.className = 'interior-canvas';
    view.dataset.windowSide = windowPolicy.side ?? 'none';
    view.dataset.windowView = windowPolicy.view;
    view.dataset.floorElevation = String(windowPolicy.elevation);
    view.dataset.groundY = String(windowPolicy.groundY);
    view.tabIndex = 0;
    view.setAttribute('role', 'img');
    view.removeAttribute('aria-hidden');
    view.setAttribute('aria-label', `Illustrative ${room.name} interior. Drag or use arrow keys to look around.`);
    content.append(view);
    content.classList.add('interior-ready');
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
      camera.position.set(-.4, 2.8 - ease * 1.12, 5.1 - ease * .6);
      const look = new Vector3(Math.sin(yaw) * 6, Math.sin(pitch) * 5 + 1.5, -Math.cos(yaw) * 6);
      camera.lookAt(look);
      renderer.render(scene, camera);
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
      view.remove(); world.dispose(); renderer.dispose(); renderer.forceContextLoss();
      content.classList.remove('interior-ready');
    };
  });
}

export function mountEnvironment() {
  const disposers = [];
  const floorObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      floorObserver.unobserve(entry.target);
      try { disposers.push(makeFloor(entry.target)); } catch { /* The original SVG remains available. */ }
    }
  }, { rootMargin: '500px' });
  document.querySelectorAll('.floor-plan').forEach(plan => floorObserver.observe(plan));
  const content = document.querySelector('#room-preview-content');
  const tools = document.querySelector('.room-view-tools');
  let disposeInterior;
  function showInterior() {
    disposeInterior?.(); disposeInterior = undefined; tools.hidden = true;
    if (content.querySelector('img')) return;
    const room = rooms.find(room => room.id === content.dataset.roomId);
    if (!room) return;
    try {
      disposeInterior = makeInterior(content, room);
      tools.hidden = false;
      document.querySelector('#preview-caption').textContent = 'Illustrative interior · Classroom photos coming later';
    } catch { content.classList.remove('interior-ready'); }
  }
  document.addEventListener('campusbook:room', showInterior);
  if (content.dataset.roomId) showInterior();
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    floorObserver.disconnect(); disposers.forEach(dispose => dispose()); disposeInterior?.();
    document.removeEventListener('campusbook:room', showInterior);
  }, { once: true });
}
