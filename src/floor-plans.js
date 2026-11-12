import rooms from './rooms.json';
import { floorStaircases } from './staircases.js';

// Generated from model/build_campus.py. The rectangles are schematic traces
// of L10 and L20; labels use the plan points in rooms.json.
const geometry = /* BEGIN PLAN GEOMETRY */ {"shells":{"1":[[40,120,178,650],[178,150,254,416],[267,189,567,415],[565,251,670,418],[668,86,854,418],[855,252,919,418],[917,220,1278,417],[947,140,1250,232],[1045,115,1250,233],[53,644,203,858],[176,417,1247,607],[268,606,1248,844],[1247,415,1286,806]],"2":[[39,126,218,463],[43,462,269,666],[53,665,209,883],[268,158,578,431],[577,264,676,431],[675,81,872,431],[872,261,968,462],[969,146,1308,432],[1066,121,1278,151],[267,430,1280,464],[267,624,1275,867],[1255,465,1310,626]]},"rooms":{"1":[["101 M","Media Center",[57,650,175,850]],["103 A","Multi-Interactive",[672,90,851,188]],["160 E","Multipurpose",[1031,235,1177,350]],["","Reception",[47,129,171,410]],["","Cafeteria",[273,196,560,345]],["","Main Lobby",[82,422,172,640]],["","Music",[675,195,737,348]],["","Dance",[777,195,847,348]],["","Practice",[796,357,847,412]],["","Classroom",[274,747,332,839]],["","Classroom",[342,747,399,839]],["","Classroom",[408,747,461,839]],["","Classroom",[473,747,525,839]],["","Classroom",[538,747,617,839]],["","Classroom",[665,747,724,839]],["","Classroom",[734,747,793,839]],["","Classroom",[801,747,849,839]],["","Classroom",[895,747,978,839]],["","Classroom",[988,747,1047,839]],["","Classroom",[1058,747,1109,839]],["","Classroom",[1119,747,1170,839]],["","Classroom",[1181,747,1242,839]],["","Classroom",[374,612,462,702]],["","Classroom",[471,612,559,702]],["","Classroom",[662,612,750,702]],["","Classroom",[761,612,849,702]],["","Classroom",[952,612,1040,702]],["","Classroom",[1050,612,1138,702]],["","Classroom",[953,148,1040,218]],["","Classroom",[1052,122,1112,229]],["","Classroom",[1181,122,1244,212]],["","Classroom",[922,225,1025,282]],["","Classroom",[922,291,1025,347]],["","Classroom",[1182,255,1272,347]],["","Classroom",[921,359,1022,413]],["","Classroom",[1151,359,1244,413]]],"2":[["202 M","Meeting Room 1",[46,532,141,627]],["203 M","Meeting Room 2",[111,468,143,526]],["204 M","Meeting Room 3",[46,468,107,526]],["260 E","Multipurpose",[1043,236,1200,360]],["","Head of School",[46,135,174,260]],["","Administration",[46,268,172,460]],["","Faculty",[57,668,203,873]],["","Art Studio",[681,96,867,425]],["","Computer Lab",[273,269,391,358]],["","Book Room",[273,369,391,425]],["","Science Lab",[459,270,573,358]],["","Science Equipment",[459,369,573,425]],["","Science Lab",[274,163,369,228]],["","Science Lab",[378,163,470,228]],["","Science Lab",[479,163,573,228]],["","Classroom",[274,769,332,863]],["","Classroom",[344,769,404,863]],["","Classroom",[412,769,465,863]],["","Classroom",[475,769,527,863]],["","Classroom",[540,769,631,863]],["","Classroom",[677,769,736,863]],["","Classroom",[745,769,804,863]],["","Classroom",[814,769,862,863]],["","Classroom",[921,769,988,863]],["","Classroom",[998,769,1050,863]],["","Classroom",[1060,769,1108,863]],["","Classroom",[1120,769,1170,863]],["","Classroom",[1181,769,1227,863]],["","Classroom",[1235,769,1271,863]],["","Classroom",[379,632,472,725]],["","Classroom",[481,632,574,725]],["","Classroom",[674,632,767,725]],["","Classroom",[778,632,871,725]],["","Classroom",[977,632,1070,725]],["","Classroom",[1081,632,1174,725]],["","ES Classroom",[972,151,1038,259]],["","ES Classroom",[1044,151,1136,228]],["","ES Classroom",[1210,164,1300,219]],["","ES Classroom",[975,266,1035,358]],["","ES Classroom",[1207,269,1272,356]],["","ES Classroom",[974,367,1067,424]],["","ES Classroom",[1076,367,1170,424]],["","ES Classroom",[1210,366,1272,424]]]}} /* END PLAN GEOMETRY */;

// Rotate the landscape drawings clockwise. Labels stay upright because the
// coordinates are projected before rendering.
export const planViewBox = '0 0 860 1330';
const project = ([x, y]) => ({ x: 915 - y, y: x - 10 });
const rectangle = ([left, top, right, bottom]) => ({
  ...project([left, bottom]),
  width: bottom - top,
  height: right - left,
});

function contains([left, top, right, bottom], [x, y]) {
  return x >= left && x <= right && y >= top && y <= bottom;
}

function area([left, top, right, bottom]) {
  return (right - left) * (bottom - top);
}

// Draw just the union perimeter. This keeps adjacent slabs readable as
// one building and preserves the open-to-below areas on the second floor.
function perimeter(rectangles) {
  const xs = [...new Set(rectangles.flatMap(r => [r.x, r.x + r.width]))].sort((a, b) => a - b);
  const ys = [...new Set(rectangles.flatMap(r => [r.y, r.y + r.height]))].sort((a, b) => a - b);
  const cells = xs.slice(0, -1).map((x, i) => ys.slice(0, -1).map((y, j) => {
    const cx = (x + xs[i + 1]) / 2;
    const cy = (y + ys[j + 1]) / 2;
    return rectangles.some(r => cx > r.x && cx < r.x + r.width && cy > r.y && cy < r.y + r.height);
  }));
  const segments = [];
  for (const [i, column] of cells.entries()) {
    for (const [j, filled] of column.entries()) {
      if (!filled) continue;
      const [l, r, t, b] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
      if (!cells[i - 1]?.[j]) segments.push(`M${l} ${t}V${b}`);
      if (!cells[i + 1]?.[j]) segments.push(`M${r} ${t}V${b}`);
      if (!column[j - 1]) segments.push(`M${l} ${t}H${r}`);
      if (!column[j + 1]) segments.push(`M${l} ${b}H${r}`);
    }
  }
  return segments.join('');
}

const facilityLabels = {
  Bathroom: 'WC',
  'Accessible Bathroom': 'WC',
  'Engine Room': 'MECH',
  'Mop Room': 'MOP',
};

function placeLabels(list, slabs, floor) {
  const placed = floorStaircases(floor).map(stair => ({ x: stair.x, y: stair.y, w: 90, h: 94 }));
  const inside = (x, y) => slabs.some(r => x >= r.x && x <= r.x+r.width && y >= r.y && y <= r.y+r.height);
  // Keep requestable room labels in their rooms first.
  const ordered = [...list].sort((a, b) =>
    Number(b.requestable) - Number(a.requestable) || a.y - b.y || a.x - b.x);
  for (const room of ordered) {
    const { x, y } = room;
    const w = Math.max(32, room.label.length * 13 + 14);
    const h = 30;
    const f = room.footprint;
    const candidates = [
      ...(f && f.width >= w && f.height >= h ? [[f.x + f.width / 2, f.y + f.height / 2]] : []),
      [x, y],
      ...[14, 26, 40, 55, 74, 96].flatMap(n =>
        [[x+n,y],[x-n,y],[x,y+n],[x,y-n],[x+n,y+n],[x-n,y+n],[x+n,y-n],[x-n,y-n]]),
    ];
    const contained = candidates.filter(([px, py]) =>
      px >= w / 2 + 3 && px <= 857 - w / 2 &&
      py >= h / 2 + 3 && py <= 1327 - h / 2 &&
      inside(px, py) &&
      [[-w/2,-h/2],[w/2,-h/2],[-w/2,h/2],[w/2,h/2]].every(([dx,dy]) => inside(px+dx,py+dy))
    );
    const [labelX, labelY] = contained.find(([px, py]) =>
      placed.every(p => Math.abs(p.x-px) >= (p.w+w)/2+4 || Math.abs(p.y-py) >= (p.h+h)/2+4)
    ) ?? contained[0] ?? [x, y];
    Object.assign(room, { labelX, labelY, labelWidth: w, labelHeight: h });
    placed.push({ x: labelX, y: labelY, w, h });
  }
}

function buildFloor(floor) {
  const slabs = geometry.shells[floor].map(rectangle);
  const traces = geometry.rooms[floor].map(([code, name, bounds]) => ({ code, name, bounds }));
  const footprints = traces.map(({ bounds }) => rectangle(bounds));
  const planRooms = rooms.filter(room => room.floor === floor).map(room => {
    const indexed = traces.map((trace, i) => ({ ...trace, i }));
    const trace = indexed.find(t => t.code && t.code === room.code) ??
      indexed.filter(t => contains(t.bounds, room.point)).sort((a, b) => area(a.bounds) - area(b.bounds))[0];
    return {
      ...room,
      ...project(room.point),
      label: room.code ?? facilityLabels[room.name] ?? room.name,
      footprint: trace ? footprints[trace.i] : null,
    };
  });
  // A broad context rectangle can contain multiple room markers. Only use
  // it as an interactive footprint when the association is unambiguous.
  for (const footprint of footprints) {
    const occupants = planRooms.filter(room => room.footprint === footprint);
    if (occupants.length === 1) footprint.roomId = occupants[0].id;
    else for (const room of occupants) room.footprint = null;
  }
  placeLabels(planRooms, slabs, floor);
  return { slabs, outlinePath: perimeter(slabs), footprints, rooms: planRooms };
}

export const floorPlans = { 1: buildFloor(1), 2: buildFloor(2) };
