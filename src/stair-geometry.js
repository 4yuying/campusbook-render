// Two flights, eight risers each, turn at a half-storey landing.
// Scene dimensions are schematic plan units, shared by both floor renderings.
export function buildStairwell(world, parent, floor) {
  const {block}=world;
  const datum=floor===2?-36:0;
  const add=(x,y,z,w,h,d,color,role)=>{
    const mesh=block(parent,x,y,z,w,h,d,color);mesh.userData.stairRole=role;return mesh;
  };
  add(0,datum-.9,0,66,1.8,64,'#7a8676','base');
  // Separate entry and exit pads leave the centre open, with no floating button plinth.
  add(-17,datum-.4,26,26,.8,11,'#d8d7c3','lower-landing');
  add(17,datum+35.6,26,26,.8,11,'#e2dfca','upper-landing');
  for(let i=0;i<8;i++) {
    const lower=datum+(i+1)*2.25;
    const upper=datum+18+(i+1)*2.25;
    add(-17,lower/2+datum/2,18-i*4.5,24,lower-datum,4.5,'#d2d1bb','lower-step');
    add(17,upper/2+datum/2,-13.5+i*4.5,24,upper-datum,4.5,'#e1deca','upper-step');
    // Slim sloping handrails follow the height of each flight.
    for(const x of [-30,-3]) {

      if(i%2===0)add(x,lower+2.5,18-i*4.5,.8,5,.8,'#829381','post');
    }
    for(const x of [3,30]) {

      if(i%2===0)add(x,upper+2.5,-13.5+i*4.5,.8,5,.8,'#829381','post');
    }
  }
  const railLength=Math.hypot(40.5,18);
  for(const x of [-30,-3]) {
    const rail=add(x,datum+14,2.25,1,1,railLength,'#667d69','handrail');
    rail.rotation.x=-Math.atan2(18,-40.5);
  }
  for(const x of [3,30]) {
    const rail=add(x,datum+32,2.25,1,1,railLength,'#667d69','handrail');
    rail.rotation.x=-Math.atan2(18,40.5);
  }
  for(const x of [-30,30]) add(x,datum+23,-24,1,1,12,'#667d69','turn-rail');
  add(0,datum+17.3,-24,62,1.4,13,'#dedbc5','turn-landing');
  add(0,datum+23,-30,64,1.2,1.2,'#667d69','turn-rail');
  // Low stone cheeks support the flights; access stays open toward the corridor.
  for(const x of [-33,33]) add(x,datum+3,0,3,6,64,'#d6d5c3','cheek');
  if(floor===2) {
    // Ground-level curb makes the downward opening legible without closing its entrance.
    for(const x of [-34,34]) add(x,.7,-1,2,1.4,66,'#eee9d8','rim');
    add(0,.7,-33,70,1.4,2,'#eee9d8','rim');
  }
}

export function shaftBounds(stair) {
  const quarter=Math.abs(Number(stair.angle))===90;
  const w=quarter?66:70,h=quarter?70:66;
  return {x:stair.x-w/2,y:stair.y-h/2,width:w,height:h};
}
export function cutFloor(rect, holes) {
  let pieces=[rect];
  for(const hole of holes) pieces=pieces.flatMap(r=>{
    const l=Math.max(r.x,hole.x),t=Math.max(r.y,hole.y),right=Math.min(r.x+r.width,hole.x+hole.width),b=Math.min(r.y+r.height,hole.y+hole.height);
    if(l>=right||t>=b)return[r];
    return [{x:r.x,y:r.y,width:l-r.x,height:r.height},{x:right,y:r.y,width:r.x+r.width-right,height:r.height},{x:l,y:r.y,width:right-l,height:t-r.y},{x:l,y:b,width:right-l,height:r.y+r.height-b}].filter(p=>p.width>0&&p.height>0);
  });
  return pieces;
}
