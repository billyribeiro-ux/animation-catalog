/**
 * Underfloor heating serpentine. The page is a pinned heating plan: scroll lays the loop
 * off the manifold, room by room — each valve opening as its circuit starts, a warm
 * gradient blooming through the zone it feeds — until the whole plan is amber and the
 * loop lengths are annotated at the manifold. Every mark is a pure function of scroll
 * progress, so the readouts always agree with the drawing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SP = 30; // design px between serpentine runs
const INSET = 24; // pipe inset from the room walls, design px
const M_PER_PX = 0.032; // plan scale, metres of pipe per drawn pixel
const PIPE_SPAN = [0.02, 0.88]; // scroll span over which the pipe is laid
const HEAT_MAX = 0.42; // strongest zone bloom
const ANNOT_AT = 0.9; // scroll fraction where loop lengths appear at the manifold
const PLAN_M = [12.6, 8.4]; // true plan size in metres, for the dimension line
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const inkA = (a) => `rgba(43,36,26,${a})`;
const COPPER = '#c96a24';
const AMBER = [228, 148, 54];

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('[data-copy]');
const metersEl = document.querySelector('[data-meters]');
const pctEl = document.querySelector('[data-pct]');
const totalEl = document.querySelector('[data-total]');
const barEl = document.querySelector('[data-bar]');
const rows = [...document.querySelectorAll('[data-loop]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let u = 1;
let px = 0;
let py = 0;
let pw = 1;
let ph = 1;

const ROOMS = {
  living: { x: 0, y: 0, w: 0.62, h: 0.46 },
  kitchen: { x: 0.62, y: 0, w: 0.38, h: 0.46 },
  hall: { x: 0, y: 0.46, w: 1, h: 0.14 },
  bedroom: { x: 0, y: 0.6, w: 0.55, h: 0.4 },
  bath: { x: 0.55, y: 0.6, w: 0.23, h: 0.4 },
  study: { x: 0.78, y: 0.6, w: 0.22, h: 0.4 },
};

let pts = [];
let zoneSpan = {};
let zoneRect = {};
let walls = [];
let loopMeta = [];
let returnMeters = 0; // the leg home to the manifold
let totalPx = 1;
let manifold = { x: 0, y0: 0, portY: () => 0 };

// serpentine across a band, horizontal runs; an odd row count always exits on the right
function serpH(x0, x1, y0, y1, step) {
  let rows = Math.max(3, Math.round((y1 - y0) / step));
  if (rows % 2 === 0) rows -= 1;
  const gap = (y1 - y0) / (rows - 1);
  const out = [];
  for (let i = 0; i < rows; i++) {
    const y = y0 + gap * i;
    const left = i % 2 === 0;
    out.push([left ? x0 : x1, y], [left ? x1 : x0, y]);
    if (i < rows - 1) out.push([left ? x1 : x0, y + gap]);
  }
  return out;
}

// serpentine down a band, vertical runs; an odd column count exits at the bottom
function serpV(x0, x1, y0, y1, step, startTop = true) {
  let cols = Math.max(3, Math.round((x1 - x0) / step));
  if (cols % 2 === 0) cols -= 1;
  const gap = (x1 - x0) / (cols - 1);
  const out = [];
  for (let i = 0; i < cols; i++) {
    const x = x0 + gap * i;
    const fromTop = (i % 2 === 0) === startTop;
    out.push([x, fromTop ? y0 : y1], [x, fromTop ? y1 : y0]);
    if (i < cols - 1) out.push([x + gap, fromTop ? y1 : y0]);
  }
  return out;
}

function buildRoute() {
  const rect = (r) => ({ x0: px + r.x * pw, y0: py + r.y * ph, x1: px + (r.x + r.w) * pw, y1: py + (r.y + r.h) * ph });
  const L = rect(ROOMS.living);
  const K = rect(ROOMS.kitchen);
  const HL = rect(ROOMS.hall);
  const BE = rect(ROOMS.bedroom);
  const BA = rect(ROOMS.bath);
  const ST = rect(ROOMS.study);
  zoneRect = { living: L, kitchen: K, hall: HL, bedroom: BE, bath: BA, study: ST };

  const mX = px - 12;
  const mY0 = height * 0.5 - 78;
  const portY = (i) => mY0 + 20 + i * 27;
  manifold = { bar: px - 34, x: mX, y0: mY0, portY };

  const connY = K.y0 + 44;
  const batches = [];
  // L1 — riser and living room
  batches.push(['living', [[mX, portY(0)], [L.x0 + 26, portY(0)], [L.x0 + 26, L.y0 + INSET]]]);
  batches.push(['living', serpH(L.x0 + 26, L.x1 - INSET, L.y0 + INSET, L.y1 - INSET, SP * u)]);
  // L2 — through the wall into the kitchen
  batches.push([
    'kitchen',
    [
      [L.x1 - INSET, L.y1 - INSET],
      [L.x1 + 18, L.y1 - INSET],
      [L.x1 + 18, connY],
      [K.x0 + INSET + 4, connY],
      [K.x0 + INSET + 4, K.y0 + INSET],
    ],
  ]);
  batches.push(['kitchen', serpV(K.x0 + INSET + 4, K.x1 - INSET, K.y0 + INSET, K.y1 - INSET, SP * u)]);
  // the hall outbound lane
  batches.push(['hall', [[K.x1 - INSET, K.y1 - INSET], [K.x1 - INSET, HL.y1 - 16], [BE.x0 + 26, HL.y1 - 16]]]);
  // L3 — bedroom
  batches.push(['bedroom', [[BE.x0 + 26, HL.y1 - 16], [BE.x0 + 26, BE.y0 + INSET]]]);
  batches.push(['bedroom', serpH(BE.x0 + 26, BE.x1 - INSET, BE.y0 + INSET, BE.y1 - INSET, SP * u)]);
  // L4 — bath, study and the return lane
  batches.push(['bath', [[BE.x1 - INSET, BE.y1 - INSET], [BA.x0 + INSET, BE.y1 - INSET], [BA.x0 + INSET, BA.y0 + INSET]]]);
  batches.push(['bath', serpV(BA.x0 + INSET, BA.x1 - INSET, BA.y0 + INSET, BA.y1 - INSET, SP * u)]);
  batches.push([
    'study',
    [
      [BA.x1 - INSET, BA.y1 - INSET],
      [ST.x0 + INSET, BA.y1 - INSET],
    ],
  ]);
  batches.push(['study', serpV(ST.x0 + INSET, ST.x1 - INSET, ST.y0 + INSET, ST.y1 - INSET, SP * u, false)]);
  batches.push(['return', [[ST.x1 - INSET, ST.y1 - INSET], [ST.x1 - INSET, HL.y0 + 16], [mX, HL.y0 + 16], [mX, portY(4)]]]);

  pts = [];
  zoneSpan = {};
  let acc = 0;
  let prev = null;
  for (const [name, batch] of batches) {
    const start = acc;
    for (const q of batch) {
      if (prev) acc += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      pts.push(q);
      prev = q;
    }
    if (!zoneSpan[name]) zoneSpan[name] = [start, acc];
    else zoneSpan[name][1] = acc;
  }
  totalPx = acc;
  // spans are measured in pixels; store them as fractions of the whole circuit
  for (const k in zoneSpan) zoneSpan[k] = [zoneSpan[k][0] / totalPx, zoneSpan[k][1] / totalPx];

  const mOf = (a, b) => Math.round(((b - a) * totalPx * M_PER_PX) / u);
  loopMeta = [
    { label: 'L1 LIVING', port: 0, f0: zoneSpan.living[0], f1: zoneSpan.living[1] },
    { label: 'L2 KITCHEN·HALL', port: 1, f0: zoneSpan.kitchen[0], f1: zoneSpan.hall[1] },
    { label: 'L3 BEDROOM', port: 2, f0: zoneSpan.bedroom[0], f1: zoneSpan.bedroom[1] },
    { label: 'L4 BATH·STUDY', port: 3, f0: zoneSpan.bath[0], f1: zoneSpan.study[1] },
  ];
  for (const l of loopMeta) l.meters = mOf(l.f0, l.f1);
  returnMeters = mOf(zoneSpan.study[1], 1);
  totalEl.textContent = `${Math.round((totalPx * M_PER_PX) / u)} m`;

  // interior walls, with door gaps where the pipe crosses (and a couple of doors for company)
  const wallLK = px + ROOMS.living.w * pw;
  const dropX = K.x1 - INSET;
  const bedX = BE.x0 + 26;
  const retX = ST.x1 - INSET;
  const floorY = BE.y1 - INSET;
  walls = [
    { dir: 'v', pos: wallLK, a: py, b: HL.y0, gaps: [[connY - 17, connY + 17], [floorY - 16, floorY + 16], [py + ph * 0.3, py + ph * 0.3 + 34]] },
    { dir: 'h', pos: HL.y0, a: px, b: wallLK, gaps: [[px + pw * 0.2, px + pw * 0.2 + 34], [px + pw * 0.42, px + pw * 0.42 + 34]] },
    { dir: 'h', pos: HL.y0, a: wallLK, b: px + pw, gaps: [[dropX - 17, dropX + 17]] },
    { dir: 'h', pos: HL.y1, a: px, b: px + pw, gaps: [[bedX - 17, bedX + 17], [retX - 17, retX + 17]] },
    { dir: 'v', pos: px + ROOMS.bedroom.w * pw, a: HL.y1, b: py + ph, gaps: [[floorY - 16, floorY + 16]] },
    { dir: 'v', pos: px + 0.78 * pw, a: HL.y1, b: py + ph, gaps: [[floorY - 16, floorY + 16]] },
  ];
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  u = height / 720;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const panelW = copy.getBoundingClientRect().width || 400;
  px = panelW + 46;
  py = Math.round(64 * u);
  pw = width - px - 34;
  ph = height - py - Math.round(64 * u);
  pw = Math.max(120, pw);
  ph = Math.max(120, ph);
  buildRoute();
}

function headAt(len) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= len) {
      const t = (len - acc) / (d || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    acc += d;
  }
  return pts[pts.length - 1];
}

function strokePipe(len, w, style) {
  if (len <= 0) return;
  ctx.strokeStyle = style;
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d <= len) {
      ctx.lineTo(pts[i][0], pts[i][1]);
      acc += d;
    } else {
      const t = (len - acc) / (d || 1);
      ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
      break;
    }
  }
  ctx.stroke();
}

function wallLine(dir, pos, a, b, gaps) {
  let segs = [[a, b]];
  for (const [g0, g1] of gaps) {
    segs = segs.flatMap(([s0, s1]) => {
      if (g1 <= s0 || g0 >= s1) return [[s0, s1]];
      const out = [];
      if (g0 > s0) out.push([s0, g0]);
      if (g1 < s1) out.push([g1, s1]);
      return out;
    });
  }
  ctx.beginPath();
  for (const [s0, s1] of segs) {
    if (s1 - s0 < 2) continue;
    if (dir === 'h') {
      ctx.moveTo(s0, pos);
      ctx.lineTo(s1, pos);
    } else {
      ctx.moveTo(pos, s0);
      ctx.lineTo(pos, s1);
    }
  }
  ctx.stroke();
}

function chip(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(247,242,232,0.93)';
  ctx.fill();
  ctx.strokeStyle = inkA(0.35);
  ctx.lineWidth = 1;
  ctx.stroke();
}

function render(p) {
  const pipeP = Math.max(0, Math.min(1, (p - PIPE_SPAN[0]) / (PIPE_SPAN[1] - PIPE_SPAN[0])));
  const drawnPx = totalPx * pipeP;

  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(0, 0, width, height);

  // plan sheet
  ctx.fillStyle = '#f0e9da';
  ctx.fillRect(px - 8, py - 8, pw + 16, ph + 16);
  ctx.strokeStyle = inkA(0.3);
  ctx.lineWidth = 1;
  ctx.strokeRect(px - 8, py - 8, pw + 16, ph + 16);

  // heat blooms through each zone as its pipe lands
  for (const name of ['living', 'kitchen', 'hall', 'bedroom', 'bath', 'study']) {
    const [a, b] = zoneSpan[name];
    const t = smooth(a + (b - a) * 0.3, b, pipeP);
    if (t <= 0.01) continue;
    const r = zoneRect[name];
    const cxr = (r.x0 + r.x1) / 2;
    const cyr = (r.y0 + r.y1) / 2;
    const g = ctx.createRadialGradient(cxr, cyr, 10, cxr, cyr, Math.max(r.x1 - r.x0, r.y1 - r.y0) * 0.62);
    g.addColorStop(0, `rgba(${AMBER[0]},${AMBER[1]},${AMBER[2]},${HEAT_MAX * t})`);
    g.addColorStop(1, `rgba(${AMBER[0]},${AMBER[1]},${AMBER[2]},${HEAT_MAX * t * 0.45})`);
    ctx.fillStyle = g;
    ctx.fillRect(r.x0 + 1, r.y0 + 1, r.x1 - r.x0 - 2, r.y1 - r.y0 - 2);
  }

  // the pipe itself, laid up to the drawn length
  strokePipe(drawnPx, 8, inkA(0.85));
  strokePipe(drawnPx, 4.5, COPPER);
  if (pipeP > 0.001 && pipeP < 0.999) {
    const [hx, hy] = headAt(drawnPx);
    ctx.fillStyle = '#f2a45c';
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, TAU);
    ctx.fill();
  }

  // walls over the pipe, with gaps at the crossings
  ctx.strokeStyle = inkA(0.9);
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.strokeStyle = inkA(0.75);
  ctx.lineWidth = 2;
  for (const w of walls) wallLine(w.dir, w.pos, w.a, w.b, w.gaps);

  // room plates: name, area, and the manifold's own corner
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const name of ['living', 'kitchen', 'hall', 'bedroom', 'bath', 'study']) {
    const r = zoneRect[name];
    const room = ROOMS[name];
    const area = (room.w * PLAN_M[0] * room.h * PLAN_M[1]).toFixed(1);
    const label = name.toUpperCase();
    const cxr = name === 'hall' ? r.x0 + 260 : r.x0 + 14;
    const cyr = name === 'hall' ? (r.y0 + r.y1) / 2 - 18 : r.y0 + 12;
    ctx.font = `600 ${Math.round(12.5 * u)}px 'Inter Var', sans-serif`;
    const w = Math.max(ctx.measureText(label).width, ctx.measureText(`${area} m²`).width) + 22;
    chip(cxr, cyr, w, 37 * u, 5);
    ctx.fillStyle = inkA(0.92);
    ctx.fillText(label, cxr + 11, cyr + 16 * u);
    ctx.font = `400 ${Math.round(10.5 * u)}px 'Inter Var', sans-serif`;
    ctx.fillStyle = 'rgba(94,86,70,0.95)';
    ctx.fillText(`${area} m²`, cxr + 11, cyr + 30 * u);
  }

  // dimension line and north arrow
  const dimY = py - 20 * u;
  ctx.strokeStyle = inkA(0.55);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px, dimY);
  ctx.lineTo(px + pw, dimY);
  ctx.moveTo(px, dimY - 5 * u);
  ctx.lineTo(px, dimY + 5 * u);
  ctx.moveTo(px + pw, dimY - 5 * u);
  ctx.lineTo(px + pw, dimY + 5 * u);
  ctx.stroke();
  ctx.font = `500 ${Math.round(10.5 * u)}px 'Inter Var', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = inkA(0.7);
  ctx.fillText(`${PLAN_M[0].toFixed(2)} m`, px + pw / 2, dimY - 7 * u);
  const nx = px + pw - 26;
  const ny = py + 28;
  ctx.strokeStyle = inkA(0.7);
  ctx.beginPath();
  ctx.arc(nx, ny, 11 * u, 0, TAU);
  ctx.moveTo(nx, ny + 6 * u);
  ctx.lineTo(nx, ny - 7 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(nx - 3.5 * u, ny - 2 * u);
  ctx.lineTo(nx, ny - 8 * u);
  ctx.lineTo(nx + 3.5 * u, ny - 2 * u);
  ctx.closePath();
  ctx.fillStyle = inkA(0.7);
  ctx.fill();

  // the manifold and its valves
  ctx.textAlign = 'center';
  ctx.font = `500 ${Math.round(9 * u)}px 'Inter Var', sans-serif`;
  ctx.fillStyle = inkA(0.65);
  ctx.fillText('MANIFOLD', manifold.x, manifold.y0 - 10 * u);
  ctx.beginPath();
  ctx.roundRect(manifold.bar, manifold.y0, 16, 148, 6);
  ctx.fillStyle = '#ddd3bf';
  ctx.fill();
  ctx.strokeStyle = inkA(0.8);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const y = manifold.portY(i);
    const open = i === 4 ? pipeP > 0.99 : pipeP >= loopMeta[i].f0;
    ctx.beginPath();
    ctx.arc(manifold.x, y, 7, 0, TAU);
    ctx.fillStyle = '#efe9db';
    ctx.fill();
    ctx.strokeStyle = inkA(0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    if (open) {
      ctx.fillStyle = COPPER;
      ctx.beginPath();
      ctx.arc(manifold.x, y, 4.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = inkA(0.9);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(manifold.x, y - 5.5);
      ctx.lineTo(manifold.x, y + 5.5);
      ctx.stroke();
    } else {
      ctx.strokeStyle = inkA(0.55);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(manifold.x - 5.5, y);
      ctx.lineTo(manifold.x + 5.5, y);
      ctx.stroke();
    }
  }

  // loop lengths annotated at the manifold once the circuit is home
  loopMeta.forEach((l, i) => {
    const a = smooth(ANNOT_AT + i * 0.02, ANNOT_AT + 0.05 + i * 0.02, p);
    if (a <= 0.02) return;
    const y = manifold.portY(l.port);
    ctx.globalAlpha = a;
    chip(px - 2, y - 10, 182, 20, 4);
    ctx.strokeStyle = inkA(0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(manifold.x + 7, y);
    ctx.lineTo(px - 2, y);
    ctx.stroke();
    ctx.font = `500 ${Math.round(11 * u)}px 'Inter Var', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkA(0.92);
    ctx.fillText(`${l.label}  ${l.meters} m`, px + 8, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  });

  // the leg home to the manifold, annotated like the four loops so the chips sum to the total
  {
    const y = manifold.portY(4);
    ctx.globalAlpha = smooth(ANNOT_AT + 0.06, ANNOT_AT + 0.11, p);
    chip(px - 2, y - 10, 182, 20, 4);
    ctx.strokeStyle = inkA(0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(manifold.x + 7, y);
    ctx.lineTo(px - 2, y);
    ctx.stroke();
    ctx.font = `500 ${Math.round(11 * u)}px 'Inter Var', sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkA(0.92);
    ctx.fillText(`RETURN LEG  ${returnMeters} m`, px + 8, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  // readouts, derived from the same drawing
  metersEl.textContent = `${Math.round((drawnPx * M_PER_PX) / u)} m`;
  pctEl.textContent = `${Math.round(pipeP * 100)}%`;
  barEl.style.transform = `scaleX(${pipeP})`;
  loopMeta.forEach((l, i) => {
    const st = pipeP <= l.f0 ? 'pending' : pipeP < l.f1 ? 'charging' : 'warm';
    const row = rows[i];
    if (row.dataset.state !== st) {
      row.dataset.state = st;
      row.querySelector('[data-st]').textContent = st;
    }
  });
}

let dirty = true;
let lastP = -1;
const progress = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
};
window.addEventListener('scroll', () => {
  dirty = true;
}, { passive: true });
window.addEventListener('resize', () => {
  layout();
  dirty = true;
  lastP = -1;
});

layout();
document.fonts.ready.then(() => {
  dirty = true;
  lastP = -1;
});
function tick() {
  if (dirty) {
    dirty = false;
    const p = progress();
    if (p !== lastP) {
      lastP = p;
      render(p);
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
