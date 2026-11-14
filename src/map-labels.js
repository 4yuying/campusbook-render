// Packing runs only when changing between desktop and mobile, never during a pan.
const offsets=[];for(let x=-128;x<=128;x+=8)for(let y=-128;y<=128;y+=8)offsets.push([x,y]);offsets.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2);
const hits=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+4&&Math.abs(a.y-b.y)<(a.h+b.h)/2+4;
const measure=document.createElement('canvas').getContext('2d');
export function orientRoomLabels(drawing,desktop){
 drawing.querySelectorAll('.desktop-label-leader').forEach(e=>e.remove());
 const groups=[...drawing.querySelectorAll('.room-label')];
 if(!desktop){for(const g of groups){const x=+g.dataset.labelX,y=+g.dataset.labelY,t=g.querySelector('text'),r=g.querySelector('rect'),w=+g.dataset.labelWidth,h=+g.dataset.labelHeight;g.setAttribute('transform','');r.setAttribute('x',x-w/2);r.setAttribute('y',y-h/2);r.setAttribute('width',w);r.setAttribute('height',h);t.setAttribute('x',x);t.setAttribute('y',y);t.style.fontSize='';t.style.fontWeight='';}return}
 measure.font='650 19px system-ui';
 const placed=[...drawing.querySelectorAll('.plaza-label,.stair-text')].map(t=>{const stair=t.classList.contains('stair-text');return{x:+(t.dataset.baseX??t.getAttribute('x'))+(stair?43:0),y:+(t.dataset.baseY??t.getAttribute('y'))-(stair?43:0),w:26,h:measure.measureText(t.textContent).width+10}});
 const records=groups.map(g=>({g,t:g.querySelector('text'),r:g.querySelector('rect'),a:g.closest('a'),x:+g.dataset.labelX,y:+g.dataset.labelY}));
 records.sort((a,b)=>Number(!/\d/.test(a.t.textContent))-Number(!/\d/.test(b.t.textContent)));
 for(const record of records){const {g,t,r,a}=record,w=Math.ceil(measure.measureText(t.textContent).width)+14,h=34;
  const f=a.querySelector('.room-footprint');const inside=(x,y)=>!f||x-h/2>=+f.getAttribute('x')+2&&x+h/2<=+f.getAttribute('x')+(+f.getAttribute('width'))-2&&y-w/2>=+f.getAttribute('y')+2&&y+w/2<=+f.getAttribute('y')+(+f.getAttribute('height'))-2;
  const candidates=offsets.map(([dx,dy])=>({x:record.x+dx,y:record.y+dy,w:h,h:w,cost:dx*dx+dy*dy+(inside(record.x+dx,record.y+dy)?0:2500)})).filter(p=>p.x>=h/2+6&&p.x<=854-h/2&&p.y>=w/2+6&&p.y<=1324-w/2).sort((a,b)=>a.cost-b.cost);
  let box=candidates.find(p=>placed.every(other=>!hits(p,other)));
  // Reserve a nearby corridor position if a particularly dense cluster needs it.
  if(!box){for(let x=30;x<830;x+=12)for(let y=50;y<1280;y+=12){const p={x,y,w:h,h:w,cost:(x-record.x)**2+(y-record.y)**2};if(placed.every(other=>!hits(p,other))&&(!box||p.cost<box.cost))box=p}}
  box??={x:record.x,y:record.y,w:h,h:w};placed.push(box);
  const {x,y}=box;g.setAttribute('transform',`rotate(90 ${x} ${y})`);r.setAttribute('x',x-w/2);r.setAttribute('y',y-h/2);r.setAttribute('width',w);r.setAttribute('height',h);t.setAttribute('x',x);t.setAttribute('y',y);t.style.fontSize='19px';t.style.fontWeight='650';
  const sx=+a.dataset.roomX,sy=+a.dataset.roomY;
  if(Math.hypot(x-sx,y-sy)>8){const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('class','room-leader desktop-label-leader');line.setAttribute('d',`M${sx} ${sy}L${x} ${y}`);a.insertBefore(line,g)}
 }
}
