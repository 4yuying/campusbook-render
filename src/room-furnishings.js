// Furnishings illustrate the uses confirmed by the user. They do not establish capacity.
export function roomKind(room) {
  if (room.kind) return room.kind;
  if (/Bathroom/.test(room.name)) return 'bathroom';
  if (/Engine/.test(room.name)) return 'mechanical';
  if (/Mop/.test(room.name)) return 'utility';
  return /Meeting|Multipurpose|Interactive/.test(room.name) ? 'meeting' : 'classroom';
}

export function furnishRoom(world, parent, room, overview = false) {
  const { block, chair, desk, plant, cylinder, sphere } = world;
  const kind = roomKind(room);
  const wood = '#bca17c', metal = '#8e9c96', white = '#e9ece3';
  function shelf(x, z, books = false) {
    for (const dx of [-.65, .65]) block(parent, x + dx, 1.05, z, .07, 2.1, .65, metal);
    for (const y of [.28, .83, 1.38, 1.93]) {
      block(parent, x, y, z, 1.42, .07, .68, books ? wood : metal);
      const count = books ? (overview ? 3 : 7) : 2;
      for (let i = 0; i < count; i++) {
        const color = ['#71847b', '#bb9a75', '#74809a', '#b5b494'][i % 4];
        block(parent, x - .55 + i * (1.1 / count), y + .2, z, books ? .11 : .42, .34, books ? .4 : .5, color);
      }
    }
  }
  function artwork(x, z, color, onSide = false) {
    block(parent, x, 1.8, z, onSide ? .08 : 1.55, 1.35, onSide ? 1.55 : .08, '#816c55');
    block(parent, x + (onSide ? .05 : 0), 1.8, z + (onSide ? 0 : .05), onSide ? .05 : 1.36, 1.16, onSide ? 1.36 : .05, color);
    const accent = block(parent, x + (onSide ? .09 : .25), 1.85, z + (onSide ? .25 : .09), onSide ? .03 : .35, .72, onSide ? .35 : .03, '#e9cf9d');
    accent.rotation.z = onSide ? 0 : -.3;
  }
  function robot(x, z) {
    block(parent, x, .94, z, .58, .22, .42, '#d0a34c', true);
    block(parent, x, 1.12, z, .23, .15, .23, '#758792', true);
    for (const dx of [-.32, .32]) {
      const wheel = cylinder(parent, x + dx, .9, z, .12, .1, '#34433e');
      wheel.rotation.z = Math.PI / 2;
    }
    block(parent, x, 1.28, z, .035, .18, .035, metal);
  }
  if (kind === 'lecture') {
    block(parent, 0, .18, -4.3, 7.8, .36, 1.9, '#9d8567');
    block(parent, 0, .88, -4.4, .85, 1.4, .65, wood, true);
    for (let row = 0; row < (overview ? 3 : 5); row++) for (const x of [-2.7, -1.5, 1.5, 2.7]) chair(parent, x, -2.2 + row * 1.45);
    return;
  }
  if (kind === 'entrance') {
    block(parent, 0, .03, 3.5, 4.3, .06, 2.2, '#6c7b68');
    for (const x of [-1.15, 1.15]) {
      block(parent, x, 1.45, -5.32, 2.2, 2.9, .09, '#a6c1bd');
      block(parent, x + .6, 1.35, -5.22, .06, .65, .07, metal);
    }
    for (const x of [-2.3, 0, 2.3]) block(parent, x, 1.5, -5.24, .08, 3, .16, '#5a7068');
    plant(parent, -3.7, -4.5, 1.3); plant(parent, 3.7, -4.5, 1.3);
    return;
  }
  if (kind === 'gallery') {
    for (const [i, x] of [-2.8, 0, 2.8].entries()) artwork(x, -5.31, ['#b17a5c', '#6b8b85', '#86966c'][i]);
    for (const [i, z] of [-3, 0, 3].entries()) artwork(-4.34, z, ['#7f8f9f', '#b6a47d', '#b27c70'][i], true);
    for (const x of [-1.8, 1.8]) for (const z of [-1.6, 1.7]) {
      block(parent, x, .47, z, 1.05, .94, 1.05, '#d5d4c7');
      const sculpture = block(parent, x, 1.23, z, .44, .6, .44, x < 0 ? '#aa795c' : '#5a7c78', true);
      sculpture.rotation.y = .55;
    }
    return;
  }
  if (kind === 'robotics') {
    for (const x of [-2.1, 2.1]) for (const z of [-2, 1.6]) {
      desk(parent, x, z, 2.4, 1.35); robot(x, z);
      chair(parent, x - .65, z + 1); chair(parent, x + .65, z + 1);
    }
    shelf(-3.6, -4.8);
    return;
  }
  if (kind === 'exam' || kind === 'classroom' || kind === 'large-classroom' || kind === 'elementary') {
    for (const x of kind === 'large-classroom' ? [-3,-1,1,3] : [-2.6,0,2.6]) for (let row = 0; row < (overview ? 3 : 4); row++) {
      desk(parent, x, -3 + row * 2, 1.12, .65);
      chair(parent, x, -2.3 + row * 2, kind === 'elementary' ? .8 : 1);
    }
    desk(parent, -2, -4.7, 1.7, .7);
    return;
  }
  if (kind === 'science-storage') {
    for(const x of [-3,3]) for(const z of [-3.5,-.7,2.1]) shelf(x,z);
    for(const x of [-1,0,1]) {
      cylinder(parent,x,.88,-4.5,.18,.55,'#a2bab3');
      block(parent,x,.55,1.3,.65,1.1,.7,'#8c9f99');
    }
    desk(parent,0,-4.5,3.6,1);
    return;
  }
  if (kind === 'storage') {
    for (const x of [-3, 3]) for (const z of [-3.5, -.7, 2.1]) shelf(x, z);
    block(parent, -.7, .43, 1.2, 1.4, .86, 1.2, '#b3a17b');
    block(parent, -.5, 1.02, 1.2, .9, .32, .85, '#c0ad88');
    for (const [i, x] of [-.6, 0, .6].entries()) for (const z of [-2.4, -1.8]) sphere(parent, x, .24, z, .23, i % 2 ? '#8b6043' : '#c78c4e');
    block(parent, 1.2, .7, 2.6, .13, 1.4, 1.2, '#748e7c');
    return;
  }
  if (kind === 'cafeteria') {
    for (const x of [-2.1, 2.1]) for (const z of overview ? [0] : [-3, 0, 3]) {
      cylinder(parent, x, .76, z, .88, .09, wood);
      cylinder(parent, x, .36, z, .09, .72, metal);
      for (const dx of [-.4, .4]) cylinder(parent, x + dx, .82, z, .16, .015, white);
      for (const side of [-1, 1]) { chair(parent, x + side * 1.25, z, 1, side * Math.PI / 2); }
    }
    block(parent, 0, .85, -4.8, 5.5, 1.7, .65, '#bfc7b9');
    return;
  }
  if (kind === 'podcast') {
    desk(parent, 0, 0, 2.8, 1.3);
    for (const x of [-.8, .8]) {
      chair(parent, x, 1.1); chair(parent, x, -1.1, 1, Math.PI);
      cylinder(parent, x, .95, .25, .025, .35, metal);
      const mic = cylinder(parent, x, 1.2, .25, .075, .23, '#273439');
      mic.rotation.x = .55;
    }
    for (const x of [-2.8, -1.4, 0, 1.4, 2.8]) block(parent, x, 1.9, -5.32, .9, 1.8, .16, '#53676a', true);
    return;
  }
  if (kind === 'music' || kind === 'band') {
    block(parent, -2.5, .9, -3.5, 2.1, 1.8, .75, '#34423e', true);
    block(parent, -2.5, .87, -2.94, 2, .08, .5, white);
    for (let i = 0; i < (overview ? 7 : 14); i++) block(parent, -3.35 + i * 1.75 / (overview ? 7 : 14), .94, -3.08, .065, .04, .24, '#2c3636');
    block(parent, -2.5, .42, -2.1, 1, .18, .5, wood, true);
    if (kind === 'band') {
      for (const [x, z, radius] of [[1.5,-2,.6],[.7,-2.4,.34],[2.3,-2.4,.34],[2.4,-1.3,.42]]) {
        cylinder(parent, x, .75, z, radius, .7, '#6b7d8c');
        cylinder(parent, x, 1.11, z, radius, .04, '#d1d4c8');
      }
      for (const x of [.2, 2.9]) { cylinder(parent, x, .75, -2.9, .025, 1.5, metal); cylinder(parent, x, 1.5, -2.9, .45, .025, '#b9a16d'); }
      for (const x of [-3, 3]) {
        block(parent, x, .5, 2.6, .95, 1, .55, '#3b4547', true);
        const guitar = sphere(parent, x, 1.15, 2.5, .35, '#af8050'); guitar.scale.z *= .3;
        block(parent, x, 1.8, 2.5, .1, 1.2, .08, wood);
      }
    } else for (const x of [.3, 2.6]) {
      chair(parent, x, 1.6);
      cylinder(parent, x, .8, .5, .025, 1.6, metal);
      const stand = block(parent, x, 1.6, .5, .7, .5, .05, '#4b5c58'); stand.rotation.x = -.3;
    }
    return;
  }
  if (kind === 'dance') {
    block(parent, 0, 1.8, -5.3, 7.8, 2.2, .09, '#b9cfca');
    const barre = cylinder(parent, 0, 1.1, -5, .035, 7.5, wood); barre.rotation.z = Math.PI / 2;
    for (const x of [-3, 3]) cylinder(parent, x, .55, -5, .025, 1.1, metal);
    block(parent, -3.7, .42, 2.3, .8, .17, 3.2, wood, true);
    return;
  }
  if (kind === 'library' || kind === 'kindergarten-library') {
    const small = kind === 'kindergarten-library';
    for (const x of [-3.3, 3.3]) for (const z of [-3.6, -.8, 2]) shelf(x, z, true);
    if (small) {
      block(parent, 0, .025, .8, 3.5, .05, 5, '#9cae91', true);
      for (const [i, x] of [-1, 0, 1].entries()) cylinder(parent, x, .18, i % 2 ? 1.8 : -.2, .45, .32, ['#b99870', '#8b9d9b', '#b6b28b'][i]);
    } else {
      desk(parent, 0, 0, 2.3, 1.3);
      for (const x of [-.7, .7]) { chair(parent, x, 1.1); chair(parent, x, -1.1, 1, Math.PI); }
    }
    return;
  }
  if (kind === 'kindergarten') {
    block(parent, 0, .03, .7, 4.3, .06, 4.3, '#9daf99', true);
    for (const [i, x] of [-1, 0, 1].entries()) {
      block(parent, x, .22 + i * .13, 1, .5, .44 + i * .26, .5, ['#c6a171', '#7e9e9b', '#b4b37c'][i], true);
      sphere(parent, x + .25, .18, -.5, .17, '#bf8c67');
    }
    for (const x of [-2.7, 2.7]) { desk(parent, x, -2.4, 1.8, 1, .65); chair(parent, x, -1.7, .65); }
    shelf(-3.6, 3.3, true);
    return;
  }
  if (kind === 'clinic') {
    block(parent, -1.7, .4, -.5, 1.65, .6, 3.2, '#b6c7c0');
    block(parent, -1.7, .76, -.5, 1.6, .22, 3.1, white, true);
    block(parent, -1.7, .93, -1.5, 1.2, .2, .65, '#f7f5e9', true);
    block(parent, -1.7, .91, .1, 1.6, .07, 1.65, '#a1b7b3');
    block(parent, .3, 1, -.4, .08, 2, 3.6, '#b5c9c2', true);
    block(parent, 2.6, 1, -4.5, 1.5, 2, .65, white);
    block(parent, 2.6, 1.3, -4.12, .1, .6, .02, '#6b8f76');
    block(parent, 2.6, 1.3, -4.1, .6, .1, .02, '#6b8f76');
    desk(parent, 2.8, 2, 1.6, .8); chair(parent, 2.8, 3);
    return;
  }
  if (kind === 'office') {
    desk(parent, -1.5, -1.8, 2.2, 1); chair(parent, -1.5, -.6);
    block(parent, -1.5, 1.1, -1.95, .9, .55, .06, '#465a5b');
    block(parent, 3.3, .9, -4.7, 1.6, 1.8, .65, '#b7c0b3');
    for (const z of [1.7, 3]) chair(parent, 2, z, 1, -Math.PI / 2);
    return;
  }
  if (kind === 'bathroom' || kind === 'accessible-bathroom') {
    for (const x of kind === 'accessible-bathroom' ? [1.5] : [-2.7, 0, 2.7]) {
      block(parent, x, .85, -4.1, .8, 1.1, .4, white, true);
      cylinder(parent, x, .43, -3.4, .4, .55, white);
      cylinder(parent, x, .72, -3.35, .32, .04, '#c4cebf');
      if (kind === 'bathroom') block(parent, x - 1.1, 1.15, -3.6, .08, 2.3, 2.6, '#c7d0bf');
    }
    for (const x of [-2.5, 0]) {
      block(parent, x, .85, 2.6, 1.3, .18, .75, white, true);
      cylinder(parent, x, .64, 2.6, .12, 1.1, '#c8d2c2');
      const basin = sphere(parent, x, .97, 2.6, .36, '#dce4d6'); basin.scale.y *= .25;
    }
    if (kind === 'accessible-bathroom') {
      const rail = cylinder(parent, 2.3, .9, -3.5, .035, 1.5, metal); rail.rotation.x = Math.PI / 2;
      block(parent, -3.5, .06, -1, 1.2, .12, 1.2, '#9eb7b4');
    }
    return;
  }
  if (kind === 'mechanical') {
    for (const x of [-2.6, 0, 2.6]) {
      block(parent, x, 1.1, -2.7, 1.55, 2.2, 1.25, '#a8b3ad');
      for (let i = 0; i < (overview ? 3 : 8); i++) block(parent, x, .4 + i * .16, -2.04, 1.2, .04, .03, '#687f79');
      block(parent, x, .025, -1, 1.8, .05, .2, '#c6ac63');
    }
    const pipe = cylinder(parent, 0, 2.6, -4.5, .17, 7.3, '#c5cec6'); pipe.rotation.z = Math.PI / 2;
    return;
  }
  if (kind === 'utility') {
    block(parent, -2.7, .75, -3.5, 1.5, .45, 1.1, '#cbd5c5', true);
    cylinder(parent, -2.7, .36, -3.5, .1, .7, metal);
    for (const x of [1.7, 2.4, 3.1]) { cylinder(parent, x, 1, -3.7, .035, 1.9, wood); block(parent, x, .14, -3.7, .45, .25, .25, '#c6cec0'); }
    cylinder(parent, 1, .32, 1.5, .4, .6, '#7a9e9a');
    cylinder(parent, 1, .63, 1.5, .33, .02, '#496b69');
    return;
  }
  if (kind === 'recycling') {
    for (const [i, x] of [-2.2, 0, 2.2].entries()) {
      cylinder(parent, x, .6, -1.5, .6, 1.2, ['#65877a', '#708c9d', '#a6aa8e'][i]);
      cylinder(parent, x, 1.22, -1.5, .64, .09, '#586e64');
      block(parent, x, 1.28, -1.5, .55, .03, .24, '#354e44');
    }
    block(parent, 2.8, .4, 2, 1.2, .8, 1, '#b7a27b');
    return;
  }
  if (kind === 'computer') {
    for (const x of [-2.6, 0, 2.6]) for (const z of [-3,0,3]) {
      desk(parent,x,z,1.8,.85);chair(parent,x,z+1);
      block(parent,x,1.12,z-.16,1.1,.65,.07,'#354c56');
      block(parent,x,.91,z-.16,.08,.26,.08,metal);
      block(parent,x,.8,z+.16,.7,.035,.23,'#637477');
    }
    return;
  }
  if (['physics','chemistry','biology','plastic-workshop'].includes(kind)) {
    for (const x of [-2.25,2.25]) for (const z of [-2.5,1.3]) {
      desk(parent,x,z,2.6,1.6); chair(parent,x,z+1.2);
      if (kind === 'biology') {
        cylinder(parent,x,.86,z,.24,.06,white);
        block(parent,x,1.13,z,.12,.55,.15,metal);
        const tube=cylinder(parent,x,1.43,z-.12,.08,.42,'#4b6667');tube.rotation.x=.5;
        block(parent,x,1.03,z+.17,.5,.04,.4,white);
      } else if (kind === 'chemistry') {
        for (const dx of [-.65,0,.65]) {cylinder(parent,x+dx,.99,z,.16,.4,'#9bbeb7');cylinder(parent,x+dx,1.24,z,.07,.15,white);}
        block(parent,x,.83,z+.5,.6,.02,.35,'#829d96');
      } else if (kind === 'physics') {
        block(parent,x,1.1,z,1.7,.04,.12,metal);
        for(const dx of [-.7,.7]) cylinder(parent,x+dx,1,z,.025,.5,metal);
        sphere(parent,x,1,z,.17,'#d3b26c');block(parent,x+.7,.94,z+.35,.35,.25,.25,'#557f91');
      } else {
        for(const dx of [-.6,0,.6]) block(parent,x+dx,.87,z,.35,.16,.35,['#729b8c','#cfaa70','#7d9fba'][Math.round((dx+.6)/.6)]);
      }
    }
    if (kind === 'plastic-workshop') {
      for(const x of [-2,0,2]) cylinder(parent,x,.55,-4.5,.55,1.1,'#729382');
      block(parent,3.4,.8,4.1,1.2,1.6,1.1,'#94a49c');
    } else {
      shelf(-3.4,-4.7);block(parent,2.8,.85,-4.7,2,1.7,.65,'#b3c6bd');
    }
    return;
  }
  if (kind === 'art-studio') {
    for(const x of [-2.3,2.3]) for(const z of [-2.5,1.5]) {
      desk(parent,x,z,2.3,1.3);chair(parent,x,z+1.1);
      block(parent,x,1.25,z-.25,1.1,.8,.06,'#efe5cc');
      block(parent,x+.15,1.3,z-.2,.45,.3,.03,'#9c8d70');
    }
    for(const x of [-2.7,0,2.7]) artwork(x,-5.31,'#8da49b');
    return;
  }
  if (kind === 'elementary-plaza') {
    block(parent,0,.02,0,8.8,.04,10.8,'#d5d7bf');
    for(const x of [-3.1,3.1]) {
      block(parent,x,.45,0,.7,.15,4.8,wood);
      for(const z of [-1.8,1.8]) block(parent,x,.22,z,.15,.45,.3,metal);
      plant(parent,x,-4.2,1.3);
    }
    for(const x of [-1.1,1.1]) cylinder(parent,x,.18,1.5,.6,.35,'#a6bba4');
    return;
  }
  // Conference layout for meeting rooms.

  desk(parent, 0, -.3, 2.5, 4.4);
  for (const x of [-1.7, 1.7]) for (const z of [-1.6, -.2, 1.2]) chair(parent, x, z, 1, x < 0 ? -Math.PI / 2 : Math.PI / 2);
}
