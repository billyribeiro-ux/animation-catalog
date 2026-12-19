/**
 * Tile-lay landscape. One click runs the whole placement: the next tile lifts off the
 * stack, glides along an arc and seats edge-matched — river west, road north, then a
 * city east that completes, plants its pennant, takes a meeple and catches a warm glow.
 * Every frame is drawn from the time since the click, so the board rests when done.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHTS = [
  { kind: 'river', slot: [-1, 0], t0: 0.52, t1: 1.05 }, // river seats west of the meadow
  { kind: 'road', slot: [0, -1], t0: 1.05, t1: 1.2 }, // road seats north
  { kind: 'city', slot: [1, 0], t0: 1.2, t1: 1.33 }, // city seats east and completes
];
const PEEK = [0.1, 0.52]; // the top tile lifts off the stack before the first flight
const PENNANT = [1.33, 1.42]; // pole rises, flag unfurls
const MEEPLE_POP = [1.33, 1.41]; // blue meeple pops onto the city gate
const GLOW = [1.3, 1.52]; // warm glow ramps over the completed city
const STACK_N = 3;
// ---------------------------------------------------------------------------------------------

const C = {
  cloth: '#efe3c6',
  clothEdge: '#d9c79c',
  tile: '#f8f0dc',
  tileEdge: 'rgba(122, 96, 56, 0.4)',
  field: '#a9bd72',
  fieldDark: '#8fa35c',
  river: '#7fa9c8',
  riverBank: '#5d87a8',
  road: '#c2a068',
  roadEdge: '#a17f4c',
  city: '#a05a44',
  cityRoof: '#cf7840',
  stone: '#e6d9ba',
  slot: 'rgba(96, 74, 40, 0.38)',
  red: '#b5432e',
  blue: '#3e5f8a',
  wood: '#6b4a2a',
};
const EDGE_COLOR = { field: C.field, river: C.riverBank, road: C.roadEdge, city: C.city };
const TILE_EDGES = {
  meadow: { n: 'road', e: 'city', s: 'field', w: 'field' },
  river: { n: 'river', e: 'field', s: 'river', w: 'field' },
  road: { n: 'field', e: 'road', s: 'road', w: 'field' },
  city: { n: 'field', e: 'field', s: 'field', w: 'city' },
};
const TUFTS = [
  [0.1, 0.5],
  [-0.45, 0.05],
  [0.35, 0.62],
  [-0.1, 0.72],
  [0.55, 0.1],
];

const board = document.querySelector('[data-board]');
const canvas = board.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elStack = document.querySelector('[data-chip-stack]');
const elTiles = document.querySelector('[data-chip-tiles]');
const elCity = document.querySelector('[data-chip-city]');
const elHint = document.querySelector('[data-hint]');

let W = 0;
let H = 0;
let u = 150;
let s = 135;
let cx = 0;
let cy = 0;
let back = 100;
let stackX = 26;
let phase = 'idle';
let t0 = 0;

function put(el, txt) {
  if (el.textContent !== txt) el.textContent = txt;
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const easeOutBack = (x) => {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * ((t - 1) ** 3) + c1 * ((t - 1) ** 2);
};

function layout() {
  const box = board.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(320, box.width);
  H = Math.max(260, box.height);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(84, Math.min(W / 2.95, H / 3.05));
  s = u * 0.9;
  cx = W * 0.52;
  cy = H * 0.545;
  back = s * 0.66;
  stackX = 26;
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), r);
}

const slotCenter = (slot) => [cx + slot[0] * u, cy + slot[1] * u];

function tileBase(x, y, size, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const h = size / 2;
  roundRect(-h, -h, size, size, 7);
  ctx.fillStyle = C.tile;
  ctx.fill();
  ctx.strokeStyle = C.tileEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return h;
}

function edgeBands(h, edges) {
  const b = 7;
  const inset = h - b / 2 - 1;
  ctx.lineWidth = b;
  ctx.lineCap = 'butt';
  const seg = (x1, y1, x2, y2, col) => {
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  seg(-h + 1, -inset, h - 1, -inset, EDGE_COLOR[edges.n]);
  seg(inset, -h + 1, inset, h - 1, EDGE_COLOR[edges.e]);
  seg(-h + 1, inset, h - 1, inset, EDGE_COLOR[edges.s]);
  seg(-inset, -h + 1, -inset, h - 1, EDGE_COLOR[edges.w]);
}

function grassTufts(h) {
  ctx.strokeStyle = C.fieldDark;
  ctx.lineWidth = 1.6;
  TUFTS.forEach(([tx, ty]) => {
    ctx.beginPath();
    ctx.moveTo(tx * h, ty * h);
    ctx.lineTo(tx * h - 2.5, ty * h - 6);
    ctx.moveTo(tx * h, ty * h);
    ctx.lineTo(tx * h + 2.5, ty * h - 6);
    ctx.stroke();
  });
}

function paintMeadow(h) {
  roundRect(-h + 3, -h + 3, 2 * h - 6, 2 * h - 6, 5);
  ctx.fillStyle = C.field;
  ctx.fill();
  grassTufts(h);
  // road band along the north edge
  ctx.fillStyle = C.road;
  ctx.fillRect(-h + 3, -h + 3, 2 * h - 6, h * 0.24);
  ctx.strokeStyle = C.roadEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-h + 3, -h + 3 + h * 0.24);
  ctx.lineTo(h - 3, -h + 3 + h * 0.24);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.55)';
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(-h + 8, -h + 3 + h * 0.12);
  ctx.lineTo(h - 8, -h + 3 + h * 0.12);
  ctx.stroke();
  ctx.setLineDash([]);
  // city sliver along the east edge
  const w = h * 0.26;
  ctx.fillStyle = C.city;
  ctx.fillRect(h - w, -h + 3, w - 3, 2 * h - 6);
  ctx.fillStyle = C.cityRoof;
  ctx.beginPath();
  ctx.moveTo(h - w, -h + 3 + h * 0.3);
  ctx.lineTo(h - w * 0.2, -h + 3 + h * 0.16);
  ctx.lineTo(h - w * 0.2, -h + 3 + h * 0.44);
  ctx.closePath();
  ctx.fill();
  // well on the field
  ctx.fillStyle = C.stone;
  ctx.beginPath();
  ctx.arc(-h * 0.35, h * 0.32, h * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 45, 25, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function paintRiver(h) {
  roundRect(-h + 3, -h + 3, 2 * h - 6, 2 * h - 6, 5);
  ctx.fillStyle = C.field;
  ctx.fill();
  grassTufts(h);
  const riverPath = () => {
    ctx.beginPath();
    ctx.moveTo(h * 0.42, -h + 3);
    ctx.bezierCurveTo(h * 0.18, -h * 0.3, h * 0.85, h * 0.05, h * 0.55, h - 3);
  };
  ctx.lineCap = 'round';
  riverPath();
  ctx.strokeStyle = C.riverBank;
  ctx.lineWidth = h * 0.3;
  ctx.stroke();
  riverPath();
  ctx.strokeStyle = C.river;
  ctx.lineWidth = h * 0.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240, 250, 252, 0.6)';
  ctx.lineWidth = 2;
  [
    [0.3, -0.45, 0.44, -0.41],
    [0.58, 0.02, 0.72, 0.08],
    [0.5, 0.5, 0.64, 0.56],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1 * h, y1 * h);
    ctx.quadraticCurveTo((x1 + 0.07) * h, (y1 - 0.03) * h, x2 * h, y2 * h);
    ctx.stroke();
  });
  ctx.lineCap = 'butt';
}

function paintRoad(h) {
  roundRect(-h + 3, -h + 3, 2 * h - 6, 2 * h - 6, 5);
  ctx.fillStyle = C.field;
  ctx.fill();
  grassTufts(h);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(h * 0.5, h - 3);
  ctx.lineTo(h * 0.5, h * 0.45);
  ctx.quadraticCurveTo(h * 0.5, h * 0.22, h * 0.82, h * 0.2);
  ctx.strokeStyle = C.roadEdge;
  ctx.lineWidth = h * 0.19;
  ctx.stroke();
  ctx.strokeStyle = C.road;
  ctx.lineWidth = h * 0.13;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(h * 0.5, h - 6);
  ctx.lineTo(h * 0.5, h * 0.45);
  ctx.quadraticCurveTo(h * 0.5, h * 0.26, h * 0.78, h * 0.23);
  ctx.stroke();
  ctx.setLineDash([]);
  // standing stone where the road ends
  ctx.fillStyle = '#b8b09a';
  roundRect(h * 0.78 - h * 0.05, h * 0.2 - h * 0.14, h * 0.1, h * 0.18, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 45, 25, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // bush
  ctx.fillStyle = C.fieldDark;
  ctx.beginPath();
  ctx.arc(-h * 0.4, -h * 0.25, h * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'butt';
}

function paintCity(h) {
  roundRect(-h + 3, -h + 3, 2 * h - 6, 2 * h - 6, 5);
  ctx.fillStyle = C.stone;
  ctx.fill();
  // field corners outside the wall
  ctx.fillStyle = C.field;
  const cw = h * 0.2;
  [
    [-h + 4, -h + 4],
    [h - 4 - cw, -h + 4],
    [-h + 4, h - 4 - cw],
    [h - 4 - cw, h - 4 - cw],
  ].forEach(([qx, qy]) => {
    roundRect(qx, qy, cw, cw, 4);
    ctx.fill();
  });
  // wall band
  ctx.strokeStyle = C.city;
  ctx.lineWidth = h * 0.13;
  roundRect(-h * 0.72, -h * 0.72, h * 1.44, h * 1.44, h * 0.16);
  ctx.stroke();
  // keep tower with the pennant mast
  const kx = h * 0.22;
  const ky = -h * 0.02;
  const kw = h * 0.42;
  ctx.fillStyle = '#b3624a';
  ctx.fillRect(kx - kw / 2, ky - kw / 2, kw, kw);
  ctx.strokeStyle = 'rgba(60, 35, 25, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(kx - kw / 2, ky - kw / 2, kw, kw);
  ctx.fillStyle = C.cityRoof;
  ctx.beginPath();
  ctx.moveTo(kx - kw * 0.62, ky - kw / 2);
  ctx.lineTo(kx, ky - kw * 1.05);
  ctx.lineTo(kx + kw * 0.62, ky - kw / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d2a1c';
  [
    [-0.09, 0],
    [0.09, 0],
    [0, -0.14],
  ].forEach(([wx, wy]) => {
    ctx.beginPath();
    ctx.arc(kx + wx * h, ky + wy * h, h * 0.03, 0, Math.PI * 2);
    ctx.fill();
  });
  // gate towers flanking the west gate
  [
    [-0.72, -0.42],
    [-0.72, 0.3],
  ].forEach(([tx, ty]) => {
    const tw = h * 0.16;
    ctx.fillStyle = '#b3624a';
    ctx.fillRect(tx * h - tw / 2, ty * h - tw / 2, tw, tw);
    ctx.fillStyle = C.cityRoof;
    ctx.beginPath();
    ctx.moveTo(tx * h - tw * 0.7, ty * h - tw / 2);
    ctx.lineTo(tx * h, ty * h - tw * 1.35);
    ctx.lineTo(tx * h + tw * 0.7, ty * h - tw / 2);
    ctx.closePath();
    ctx.fill();
  });
  // gate arch in the west wall
  ctx.fillStyle = '#54402a';
  ctx.beginPath();
  ctx.moveTo(-h * 0.8, h * 0.12);
  ctx.lineTo(-h * 0.8, -h * 0.1);
  ctx.arc(-h * 0.72, -h * 0.1, h * 0.08, Math.PI, 0);
  ctx.lineTo(-h * 0.64, h * 0.12);
  ctx.closePath();
  ctx.fill();
}

function drawTile(kind, x, y, size, rot) {
  const h = tileBase(x, y, size, rot);
  if (kind === 'meadow') paintMeadow(h);
  else if (kind === 'river') paintRiver(h);
  else if (kind === 'road') paintRoad(h);
  else paintCity(h);
  edgeBands(h, TILE_EDGES[kind]);
  ctx.restore();
}

function drawMeeple(x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  const r = size * 0.18;
  ctx.beginPath();
  ctx.arc(0, -size * 0.32, r, 0, Math.PI * 2);
  ctx.moveTo(r * 0.9, -size * 0.26);
  ctx.quadraticCurveTo(-size * 0.3, -size * 0.18, -size * 0.26, size * 0.1);
  ctx.quadraticCurveTo(-size * 0.28, size * 0.34, -size * 0.1, size * 0.36);
  ctx.lineTo(size * 0.1, size * 0.36);
  ctx.quadraticCurveTo(size * 0.28, size * 0.34, size * 0.26, size * 0.1);
  ctx.quadraticCurveTo(size * 0.3, -size * 0.18, r * 0.9, -size * 0.26);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 10, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function slotMark(ccx, ccy) {
  ctx.save();
  ctx.strokeStyle = C.slot;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  roundRect(ccx - s / 2, ccy - s / 2, s, s, 8);
  ctx.stroke();
  ctx.restore();
}

function drawStack(t) {
  const started = FLIGHTS.filter((f) => t >= f.t0).length;
  const backs = Math.max(0, STACK_N - started);
  const peekLift = t >= PEEK[0] && t < PEEK[1] ? 14 * smooth((t - PEEK[0]) / (PEEK[1] - PEEK[0])) : 0;
  for (let i = 0; i < backs; i++) {
    const lift = i === backs - 1 ? peekLift : 0;
    const x = stackX;
    const yBottom = H - 14 - i * 7 - lift;
    roundRect(x, yBottom - back, back, back, 7);
    ctx.fillStyle = C.tile;
    ctx.fill();
    ctx.strokeStyle = C.tileEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    roundRect(x, yBottom - back, back, back, 7);
    ctx.clip();
    ctx.strokeStyle = 'rgba(122, 96, 56, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, yBottom - 6);
    ctx.lineTo(x + back - 6, yBottom - back + 6);
    ctx.moveTo(x + back - 6, yBottom - 6);
    ctx.lineTo(x + 6, yBottom - back + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + back / 2, yBottom - back / 2, back * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  return { backs, origin: [stackX + back / 2, H - 14 - back / 2] };
}

function render(now) {
  const t = phase === 'run' ? (now - t0) / 1000 : phase === 'done' ? 99 : -1;

  roundRect(0.5, 0.5, W - 1, H - 1, 18);
  ctx.fillStyle = C.cloth;
  ctx.fill();
  ctx.strokeStyle = C.clothEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(90, 70, 40, 0.07)';
  const step = u / 2;
  for (let gx = step; gx < W; gx += step) {
    for (let gy = step; gy < H; gy += step) {
      ctx.fillRect(gx, gy, 1.6, 1.6);
    }
  }

  const seatTimes = FLIGHTS.map((f) => f.t1);
  const kinds = FLIGHTS.map((f) => f.kind);
  FLIGHTS.forEach((f, i) => {
    if (t < seatTimes[i]) {
      const [ccx, ccy] = slotCenter(f.slot);
      slotMark(ccx, ccy);
    }
  });

  const [sx, sy] = slotCenter([0, 0]);
  drawTile('meadow', sx, sy, s, 0);
  drawMeeple(sx - s * 0.12, sy + s * 0.13, s * 0.3, C.red);
  FLIGHTS.forEach((f, i) => {
    if (t >= seatTimes[i]) {
      const [ccx, ccy] = slotCenter(f.slot);
      drawTile(kinds[i], ccx, ccy, s, 0);
    }
  });

  // warm glow over the completed city
  if (t >= GLOW[0]) {
    const ge = smooth((t - GLOW[0]) / (GLOW[1] - GLOW[0]));
    const [ccx, ccy] = slotCenter([1, 0]);
    const grad = ctx.createRadialGradient(ccx, ccy, s * 0.2, ccx, ccy, s * 2);
    grad.addColorStop(0, `rgba(255, 171, 64, ${0.38 * ge})`);
    grad.addColorStop(0.55, `rgba(255, 171, 64, ${0.15 * ge})`);
    grad.addColorStop(1, 'rgba(255, 171, 64, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(205, 120, 40, ${0.5 * ge * (1 - ge)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ccx, ccy, s * (0.62 + 0.45 * ge), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(205, 120, 40, ${0.18 * ge})`;
    ctx.beginPath();
    ctx.arc(ccx, ccy, s * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }

  // pennant plants on the keep
  if (t >= PENNANT[0]) {
    const pu = smooth((t - PENNANT[0]) / (PENNANT[1] - PENNANT[0]));
    const [ccx, ccy] = slotCenter([1, 0]);
    const bx = ccx + s * 0.11;
    const by = ccy - s * 0.23;
    const poleH = s * 0.52 * pu;
    ctx.strokeStyle = C.wood;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by - poleH);
    ctx.stroke();
    const fw = s * 0.3 * pu;
    const fh = s * 0.14;
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.moveTo(bx, by - poleH);
    ctx.lineTo(bx + fw, by - poleH + fh * 0.5);
    ctx.lineTo(bx, by - poleH + fh);
    ctx.closePath();
    ctx.fill();
  }

  // blue meeple takes the gate
  if (t >= MEEPLE_POP[0]) {
    const mu = smooth((t - MEEPLE_POP[0]) / (MEEPLE_POP[1] - MEEPLE_POP[0]));
    const [ccx, ccy] = slotCenter([1, 0]);
    ctx.save();
    ctx.translate(ccx - s * 0.42, ccy + s * 0.05);
    const sc = 0.5 + 0.5 * easeOutBack(mu);
    ctx.scale(sc, sc);
    drawMeeple(0, 0, s * 0.3, C.blue);
    ctx.restore();
  }

  // tiles in flight, lifted above their slots
  const stackInfo = drawStack(t);
  FLIGHTS.forEach((f) => {
    if (t >= f.t0 && t < f.t1) {
      const fu = (t - f.t0) / (f.t1 - f.t0);
      const e = smooth(fu);
      const [ccx, ccy] = slotCenter(f.slot);
      const fx = stackInfo.origin[0] + (ccx - stackInfo.origin[0]) * e;
      const fy = stackInfo.origin[1] + (ccy - stackInfo.origin[1]) * e - Math.sin(fu * Math.PI) * s * 0.55;
      ctx.save();
      ctx.globalAlpha = 0.1 + 0.1 * e;
      ctx.fillStyle = 'rgba(60, 45, 20, 1)';
      ctx.beginPath();
      ctx.ellipse(ccx, ccy + s * 0.06, s * 0.46, s * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawTile(f.kind, fx, fy, s, -0.14 * (1 - e));
    }
  });

  // readouts follow the drawing
  const seated = 1 + seatTimes.filter((st) => t >= st).length;
  put(elTiles, String(seated));
  put(elStack, String(stackInfo.backs));
  const done = t >= seatTimes[2];
  put(elCity, done ? 'CITY COMPLETE' : 'CITY OPEN');
  elCity.classList.toggle('done', done);
  put(elHint, phase === 'idle' ? 'Click the board — four tiles wait in the stack.' : phase === 'done' ? 'Click the board to lay the countryside again.' : '');
}

function frame(now) {
  render(now);
  if (phase === 'run' && (now - t0) / 1000 > GLOW[1] + 0.2) phase = 'done';
  requestAnimationFrame(frame);
}

board.addEventListener('pointerdown', () => {
  if (phase === 'run') return;
  phase = 'run';
  t0 = performance.now();
});

new ResizeObserver(layout).observe(board);
layout();
requestAnimationFrame(frame);
