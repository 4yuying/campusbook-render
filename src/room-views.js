// Map directions refer to the displayed plan, not geographic north.
// Only the two explicit user examples are verified window information.
export function roomView(room) {
  const floor = room.floor;
  const elevation = floor === 2 ? 3.8 : 0;
  const base = { floor, elevation, groundY: -.12-elevation, side: null, view: 'none', mapFacing: null, evidence: 'schematic' };
  const set = (side, view, mapFacing, extra={}) => ({ ...base, side, view, mapFacing, ...extra });
  if (['bathroom','accessible-bathroom','mechanical','utility','storage','science-storage','recycling'].includes(room.kind)) return base;
  const [number, wing] = (room.code ?? '').split(' ');
  const n = Number(number);
  if (wing === 'C') {
    if ((floor === 1 && n >=108 && n<=120) || (floor===2 && n>=208 && n<=220)) {
      return set('right','exterior','plan-left',{ heading:'plan-down', evidence:floor===1&&n===120?'user-confirmed':'schematic' });
    }
    if ((n>=101&&n<=106)||(n>=201&&n<=206)) return set('right','courtyard','plan-right',{heading:'plan-up',evidence:floor===1&&n===101?'user-confirmed':'schematic'});
    return set('right','courtyard','plan-right');
  }
  if (wing === 'M') {
    if ([101,201].includes(n)) return set('left','exterior','plan-left');
    if ([161,102,205].includes(n)) return set('right','exterior','plan-up',{heading:'plan-left'});
    if (n===206) return set('right','exterior','plan-right');
    if (n===160) return set('right','entrance','plan-down',{heading:'plan-right'});
    return set('left','corridor','plan-down');
  }
  if (wing === 'S') {
    if ([101,202,203].includes(n)) return set('right','exterior','plan-up',{heading:'plan-left'});
    if ([204,205].includes(n)) return set('right','exterior','plan-right');
    return set('left','corridor','plan-left');
  }
  if (wing === 'A') return [103,201].includes(n) ? set('right','exterior','plan-right') : set('left','gallery','plan-left');
  if (wing === 'E') {
    if ([101,102,109,110,201,202,208,260,160].includes(n)) return set('left','courtyard','plan-left');
    if ([107,108,207].includes(n)) return set('right','exterior','plan-down',{heading:'plan-right'});
    return set('right','exterior','plan-right');
  }
  return base;
}

export function buildRoomOpenings(world, parent, room) {
  const { block, plant } = world;
  const policy = roomView(room);
  const sideRotation = {right:0,left:Math.PI,back:Math.PI/2,front:-Math.PI/2};
  // Transform each wall from a right-facing wall. Adjacent walls remain solid.
  function oriented(side) {
    const rotation=sideRotation[side], cosine=Math.cos(rotation), sine=Math.sin(rotation);
    const half=side==='left'||side==='right'?4.5:5.5;
    const length=side==='left'||side==='right'?11:9;
    const box=(x,y,z,w,h,d,color)=>{
      const mesh=block(parent,x*cosine+z*sine,y,-x*sine+z*cosine,w,h,d,color);
      mesh.rotation.y=rotation;
      mesh.userData.role='room-wall';mesh.userData.wallSide=side;mesh.userData.hasOpening=side===policy.side;return mesh;
    };
    return {box,half,length};
  }
  for(const side of ['left','right','back','front']) {
    const {box,half,length}=oriented(side);
    if(side!==policy.side) {box(half,1.65,0,.18,3.3,length,'#e6e3da');continue;}
    const sill=policy.view==='corridor'?1.1:.82;
    box(half,sill/2,0,.18,sill,length,'#ebe9e1');
    box(half,3.08,0,.18,.5,length,'#ebe9e1');
    const panes=length===11?5:4;
    for(let i=0;i<=panes;i++) box(half,1.83,-length/2+i*length/panes,.22,2.1,.09,'#e5e8e3');
    box(half-.1,sill,0,.34,.09,length,'#f5f0df');
    // Outdoor geometry shares the window wall's orientation and floor datum.
    const ground=policy.groundY;
    const scenery=(x,y,z,w,h,d,color)=>{const mesh=box(x,y,z,w,h,d,color);mesh.userData.role='window-scenery';return mesh;};
    const shrub=(x,y,z,size)=>{
      // Plant helper starts at y=0; shift its new objects to the ground below.
      const before=parent.children.length;
      const rotation=sideRotation[side],c=Math.cos(rotation),s=Math.sin(rotation);
      plant(parent,x*c+z*s,-x*s+z*c,size);
      for(const object of parent.children.slice(before)){object.position.y+=y;object.userData.role='window-scenery';}
    };
    if(policy.view==='corridor') {
      scenery(half+1.65,-.07,0,3.3,.14,length,'#d2d3c1');
      scenery(half+3.3,1.65,0,.2,3.3,length,'#c7cec2');
      for(const z of [-3,0,3]) scenery(half+3.17,1.6,z,.03,2,1.2,'#a6b7ad');
    } else if(policy.view==='courtyard'||policy.view==='gallery') {
      if(room.floor===2 || policy.view==='gallery') {
        scenery(half+1.1,-.07,0,2.2,.14,length,'#c5c8b6');
        scenery(half+2.2,1.05,0,.08,.09,length,'#526e60');
        for(let z=-5;z<=5;z+=1) scenery(half+2.2,.5,z,.04,1,.04,'#71887b');
      }
      scenery(half+7.5,ground-.1,0,15,.2,26,'#dbd6bc');
      for(let z=-12;z<13;z+=2) scenery(half+7.5,ground+.015,z,15,.025,.035,'#c2c1aa');
      for(const z of [-5,4]) {
        scenery(half+6,ground+.43,z,1.9,.16,.65,'#a18b66');
        for(const dx of [-.65,.65]) scenery(half+6+dx,ground+.2,z,.1,.4,.5,'#778b7a');
        shrub(half+8,ground,z,1.2);
      }
      scenery(half+15,ground+3.6,0,.3,7.2,28,'#d3d2c2');
      for(const level of [1.7,5.5]) for(let z=-10;z<=10;z+=3) scenery(half+14.8,ground+level,z,.04,1.5,1.8,'#8da9a4');
    } else {
      scenery(half+9,ground-.1,0,18,.2,38,'#a4b493');
      scenery(half+3.4,ground+.01,0,2.4,.04,38,'#d7d4bf');
      for(let i=0;i<7;i++) shrub(half+7+i%2*2,ground,-13+i*4,2.2+i%2*.4);
      scenery(half+19,ground+2.5,-7,6,5,11,'#c6ccbf');
      for(const y of [1.6,3.7]) for(const z of [-10,-7,-4]) scenery(half+15.96,ground+y,z,.04,1.1,1.5,'#89a4a3');
    }
  }
  return policy;
}
