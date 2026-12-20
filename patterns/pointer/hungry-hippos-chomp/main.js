/**
 * Mash to chomp — a parlour-game board. One press sends four plastic hippos
 * lunging over the green on their levers; each catch sucks a marble off the
 * board, rattles the counter and drops the marble into the owner's trough.
 * Every pose, marble and count is a pure function of the time since the mash,
 * so the frames and the readouts can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MARBLES = 26;                 // total on the board (sum of OWNER_COUNTS)
const OWNER_COUNTS = [10, 6, 6, 4]; // red (south), blue (west), green (north), yellow (east)
const SEED = 7;                     // scatter is deterministic
const WINDUP = 0.1;                 // s of tilt-back before the lunge
const LUNGE = 0.38;                 // s to sweep the lever out over the board
const EAT_START = 0.58;             // s when the first marble is sucked in
const EAT_STEP = 0.03;              // s between two catches of one hippo
const SUCK = 0.16;                  // s a marble takes to travel into a mouth
const RETURN_AT = 1.02;             // s when the trip back starts
const RETURN_DUR = 0.2;             // s of the trip back
const STAGGER = [0, 0.02, 0.04, 0.05];
const SETTLED = 1.3;                // s when every hippo is home and every count is final
const REPLAY_LOCK = 0.35;           // s after SETTLED before another mash is accepted
const MARBLE_R = 11;
const HEAP_R = 10.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('#stage');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gulpedEl = document.querySelector('[data-gulped]');
const counterEl = document.querySelector('.counter');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SIDES = [
  { name: 'RED', color: '#e0453e', dark: '#a92624', rot: -Math.PI / 2 },  // south, faces up
  { name: 'BLUE', color: '#3a72d9', dark: '#2853a6', rot: 0 },            // west, faces right
  { name: 'GREEN', color: '#37a457', dark: '#256f3d', rot: Math.PI / 2 }, // north, faces down
  { name: 'YELLOW', color: '#efb32a', dark: '#c1871a', rot: Math.PI },    // east, faces left
];
const REST_REL = -Math.PI / 2 + 0.18; // lever lying back along its edge
const LUNGE_OFF = 0.12;               // lever flat out over the board
const MARBLE_COLORS = ['#f7f2e4', '#3b6fd6', '#ef8a2f', '#9ccb3b', '#2fa8a0', '#b6579c'];
const CLUSTER = [
  { fx: 0.02, fy: 0.3, r: 52 },
  { fx: -0.42, fy: -0.02, r: 46 },
  { fx: 0.1, fy: -0.34, r: 46 },
  { fx: 0.4, fy: 0.14, r: 46 },
];

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (t) => t * t * (3 - 2 * t);
const outBack = (x) => {
  const c1 = 1.2;
  const c3 = c1 + 1;
  return 1 + c3 * ((x - 1) ** 3) + c1 * ((x - 1) ** 2);
};

let W = 8;
let H = 8;
let unit = 1;
let compact = false;
let bcx = 0;
let bcy = 0;
let bw = 10;
let bh = 10;
const board = { x: 0, y: 0, w: 10, h: 10 };
const anchors = [];
const reaches = [];
const leverLen = [];
const chips = [];
const marbles = [];
const ownerMarbles = [[], [], [], []];
const counts = [0, 0, 0, 0];
let now = 0;
let mashT = null;

function placeMarbles() {
  seed = SEED;
  marbles.length = 0;
  let idx = 0;
  for (let o = 0; o < 4; o++) {
    ownerMarbles[o] = [];
    for (let k = 0; k < OWNER_COUNTS[o]; k++) {
      const c = CLUSTER[o];
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * c.r * unit;
      const mx = clamp(reaches[o][0] + Math.cos(a) * r, board.x + 68 * unit, board.x + board.w - 68 * unit);
      const my = clamp(reaches[o][1] + Math.sin(a) * r, board.y + 68 * unit, board.y + board.h - 68 * unit);
      const m = { o, k, x: mx, y: my, color: MARBLE_COLORS[idx % MARBLE_COLORS.length], eat: EAT_START + STAGGER[o] + k * EAT_STEP };
      marbles.push(m);
      ownerMarbles[o].push(m);
      idx++;
    }
  }
}

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  compact = W < 720;
  unit = clamp(Math.min(W / 1280, H / 720), 0.42, 1.25);
  const box = copy.getBoundingClientRect();
  if (!compact) {
    bcx = W * 0.66;
    bcy = H * 0.56;
    bw = Math.min(W * 0.25, 340);
    bh = Math.min(H * 0.33, 240);
  } else {
    const top = Math.min(H * 0.42, box.bottom + 10);
    bcx = W * 0.5;
    bcy = top + (H - top) * 0.52;
    bw = Math.min(W * 0.44, 340);
    bh = Math.min((H - top) * 0.31, 200);
  }
  board.x = bcx - bw;
  board.y = bcy - bh;
  board.w = bw * 2;
  board.h = bh * 2;
  const edge = 12;
  anchors[0] = [bcx, bcy + bh + edge];
  anchors[1] = [bcx - bw - edge, bcy];
  anchors[2] = [bcx, bcy - bh - edge];
  anchors[3] = [bcx + bw + edge, bcy];
  for (let i = 0; i < 4; i++) {
    const c = CLUSTER[i];
    reaches[i] = [bcx + c.fx * bw, bcy + c.fy * bh];
    const dx = reaches[i][0] - anchors[i][0];
    const dy = reaches[i][1] - anchors[i][1];
    leverLen[i] = clamp(Math.hypot(dx, dy) - 55, 90, 215);
  }
  chips[0] = [bcx + 92, board.y + board.h - 30];
  chips[1] = [board.x + 122, bcy - 96];
  chips[2] = [bcx + 175, board.y + 30];
  chips[3] = [board.x + board.w - 122, bcy - 96];
  placeMarbles();
}

function pose(o, tl) {
  if (tl === null) return { ext: 0, rel: REST_REL };
  const t = tl - STAGGER[o];
  if (t < 0) return { ext: 0, rel: REST_REL };
  if (t < WINDUP) return { ext: 0, rel: REST_REL - 0.14 * (t / WINDUP) };
  if (t < WINDUP + LUNGE) {
    const p = outBack(clamp((t - WINDUP) / LUNGE, 0, 1));
    return { ext: p, rel: REST_REL + (LUNGE_OFF - REST_REL) * p };
  }
  if (t < RETURN_AT) return { ext: 1, rel: LUNGE_OFF + Math.sin(t * 42) * 0.015 };
  if (t < RETURN_AT + RETURN_DUR) {
    const p = easeInOut(clamp((t - RETURN_AT) / RETURN_DUR, 0, 1));
    return { ext: 1 - p, rel: LUNGE_OFF + (REST_REL - LUNGE_OFF) * p };
  }
  return { ext: 0, rel: REST_REL };
}

function jawAt(t) {
  if (t < 0.58) return 0;
  if (t < 0.68) return ((t - 0.58) / 0.1) * 0.6;
  if (t < 0.73) return 0.6 - ((t - 0.68) / 0.05) * 0.48;
  if (t < 0.76) return 0.12;
  if (t < 0.86) return 0.12 + ((t - 0.76) / 0.1) * 0.5;
  if (t < 0.9) return 0.62;
  if (t < 0.98) return 0.62 - ((t - 0.9) / 0.08) * 0.62;
  return 0;
}

function hippoWorld(o, lx, ly, p) {
  const a = SIDES[o].rot + p.rel;
  const x1 = unit * (leverLen[o] + lx);
  const y1 = unit * ly;
  return [anchors[o][0] + x1 * Math.cos(a) - y1 * Math.sin(a), anchors[o][1] + x1 * Math.sin(a) + y1 * Math.cos(a)];
}

function circle(x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
}

function cap(x1, y1, x2, y2, r, fill, stroke) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.arc(x1, y1, r, a + Math.PI / 2, a - Math.PI / 2);
  ctx.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function blob(x, y, rx, ry, fill, stroke, lw, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 3;
    ctx.stroke();
  }
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), Math.max(1, r));
}

function drawHippo(o, tl) {
  const s = SIDES[o];
  const p = pose(o, tl);
  const t = tl === null ? null : tl - STAGGER[o];
  const jaw = t === null ? 0 : jawAt(t);
  ctx.save();
  ctx.translate(anchors[o][0], anchors[o][1]);
  ctx.rotate(s.rot);
  ctx.scale(unit, unit);
  blob(-32, 2, 34, 28, s.color, s.dark, 3);
  ctx.rotate(p.rel);
  cap(10, 0, leverLen[o] - 36, 0, 11, s.dark);
  ctx.translate(leverLen[o], 0);
  if (t !== null && t > WINDUP && t < RETURN_AT) {
    const q = 1 - clamp((t - WINDUP) / (RETURN_AT - WINDUP), 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${0.32 * q})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-48 - k * 22, -4 + k * 8);
      ctx.lineTo(-72 - k * 22, -4 + k * 8);
      ctx.stroke();
    }
  }
  if (jaw > 0.05) {
    ctx.beginPath();
    ctx.moveTo(44, 24);
    ctx.arc(44, 24, 50, 0.1, 0.1 + jaw * 0.85);
    ctx.closePath();
    ctx.fillStyle = '#691d24';
    ctx.fill();
  }
  ctx.save();
  ctx.translate(44, 24);
  ctx.rotate(jaw * 0.9);
  cap(0, 0, 52, 0, 11.5, s.color, s.dark);
  ctx.restore();
  circle(36, -12, 33, s.color, s.dark, 3);
  cap(30, 4, 92, 4, 22, s.color, s.dark);
  circle(78, -10, 4.5, s.dark);
  circle(90, -3, 4.5, s.dark);
  circle(14, -48, 8, s.dark);
  circle(22, -32, 8.5, '#fdf8ee', s.dark, 2);
  circle(25, -31, 4.5, '#2a1c14');
  circle(23.5, -33.5, 1.6, '#ffffff');
  ctx.restore();
}

function drawFlashes(tl) {
  if (tl === null) return;
  for (let o = 0; o < 4; o++) {
    const t = tl - STAGGER[o];
    const ft = t - 0.98;
    if (ft <= 0 || ft >= 0.12) continue;
    const p = pose(o, tl);
    const [mx, my] = hippoWorld(o, 70, 26, p);
    const q = ft / 0.12;
    ctx.strokeStyle = `rgba(255,244,214,${0.75 * (1 - q)})`;
    ctx.lineWidth = 3 * unit;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.6;
      const r0 = 14 * unit + 10 * unit * q;
      const r1 = r0 + 12 * unit;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0);
      ctx.lineTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
}

function marbleShape(x, y, r, color) {
  circle(x, y, r, color, 'rgba(30,20,10,0.28)', 1.5);
  circle(x - r * 0.3, y - r * 0.35, r * 0.28, 'rgba(255,255,255,0.85)');
}

function drawMarbles(tl) {
  for (const m of marbles) {
    let x = m.x;
    let y = m.y;
    let r = MARBLE_R * unit;
    if (tl !== null && tl > m.eat) {
      const p = (tl - m.eat) / SUCK;
      if (p >= 1) continue;
      const [tx, ty] = hippoWorld(m.o, 64, 18, pose(m.o, tl));
      const q = p * p;
      x += (tx - x) * q;
      y += (ty - y) * q;
      r *= 1 - 0.85 * p;
    }
    marbleShape(x, y, r, m.color);
  }
}

function heapSlot(k) {
  const caps = [4, 3, 2, 1];
  let row = 0;
  let rem = k;
  while (row < caps.length && rem >= caps[row]) {
    rem -= caps[row];
    row++;
  }
  const n = caps[Math.min(row, caps.length - 1)];
  return [(rem - (n - 1) / 2) * 19, -row * 18];
}

function drawHeaps(tl) {
  const P = [
    [bcx - 44 * unit, board.y + board.h - 8 - HEAP_R * unit, 0],
    [board.x + 8 + HEAP_R * unit, bcy - 78 * unit, Math.PI / 2],
    [bcx + 44 * unit, board.y + 8 + HEAP_R * unit, Math.PI],
    [board.x + board.w - 8 - HEAP_R * unit, bcy - 78 * unit, -Math.PI / 2],
  ];
  for (let o = 0; o < 4; o++) {
    for (const m of ownerMarbles[o]) {
      const appear = m.eat + SUCK + 0.04;
      if (tl === null || tl <= appear) continue;
      const pop = Math.min(1, (tl - appear) / 0.12);
      const [sx, sy] = heapSlot(m.k);
      ctx.save();
      ctx.translate(P[o][0], P[o][1]);
      ctx.rotate(P[o][2]);
      ctx.scale(unit * (0.3 + 0.7 * pop), unit * (0.3 + 0.7 * pop));
      marbleShape(sx, sy, HEAP_R, m.color);
      ctx.restore();
    }
  }
}

function drawChannels() {
  const half = 130 * unit;
  const d = 46 * unit;
  const e = 8 * unit;
  ctx.fillStyle = 'rgba(16,58,28,0.20)';
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(1, 1.5 * unit);
  const strips = [
    [bcx - half, board.y + board.h - e - d, half * 2, d],
    [bcx - half, board.y + e, half * 2, d],
    [board.x + e, bcy - half, d, half * 2],
    [board.x + board.w - e - d, bcy - half, d, half * 2],
  ];
  for (const st of strips) {
    rr(st[0], st[1], st[2], st[3], 10 * unit);
    ctx.fill();
    ctx.stroke();
  }
}

function drawChips() {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let o = 0; o < 4; o++) {
    const label = `${SIDES[o].name} ${counts[o]}`;
    ctx.font = `600 ${Math.max(9, Math.round(14 * unit))}px "Inter Var", Inter, sans-serif`;
    const tw = ctx.measureText(label).width;
    const w = tw + 40 * unit;
    const h = 30 * unit;
    const [cx0, cy0] = chips[o];
    rr(cx0 - w / 2, cy0 - h / 2, w, h, 9 * unit);
    ctx.fillStyle = 'rgba(255,251,242,0.96)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, unit);
    ctx.strokeStyle = 'rgba(32,26,18,0.28)';
    ctx.stroke();
    circle(cx0 - w / 2 + 15 * unit, cy0, 6 * unit, SIDES[o].color, SIDES[o].dark, 1.2);
    ctx.fillStyle = '#2a2118';
    ctx.fillText(label, cx0 - w / 2 + 26 * unit, cy0 + 0.5);
  }
}

function computeCounts(tl) {
  counts[0] = 0;
  counts[1] = 0;
  counts[2] = 0;
  counts[3] = 0;
  if (tl === null) return;
  for (const m of marbles) {
    if (tl > m.eat + SUCK + 0.04) counts[m.o]++;
  }
}

function updateDom(tl) {
  const total = counts[0] + counts[1] + counts[2] + counts[3];
  const txt = String(Math.min(total, MARBLES)).padStart(2, '0');
  if (gulpedEl.textContent !== txt) gulpedEl.textContent = txt;
  counterEl.classList.toggle('rattle', tl !== null && tl < SETTLED);
}

function render() {
  const tl = mashT === null ? null : now - mashT;
  ctx.fillStyle = '#f2e9d6';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(90,60,30,0.13)';
  ctx.beginPath();
  ctx.ellipse(bcx, bcy + bh + 14 * unit, bw * 1.04 + 20 * unit, bh * 1.04 + 12 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  rr(board.x, board.y, board.w, board.h, 36 * unit);
  ctx.fillStyle = '#3fae52';
  ctx.fill();
  ctx.lineWidth = 3.5 * unit;
  ctx.strokeStyle = '#2c8a3f';
  ctx.stroke();
  rr(board.x + 62 * unit, board.y + 62 * unit, board.w - 124 * unit, board.h - 124 * unit, 24 * unit);
  ctx.fillStyle = '#4cbd60';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bcx, bcy, Math.max(8, Math.min(bw, bh) * 0.44), 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2 * unit;
  ctx.stroke();
  const g = ctx.createLinearGradient(0, board.y, 0, board.y + board.h * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,0.13)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  rr(board.x, board.y, board.w, board.h * 0.5, 36 * unit);
  ctx.fill();
  drawChannels();
  computeCounts(tl);
  drawHeaps(tl);
  drawMarbles(tl);
  for (let o = 0; o < 4; o++) drawHippo(o, tl);
  drawFlashes(tl);
  drawChips();
  updateDom(tl);
}

hero.addEventListener('pointerdown', () => {
  if (mashT === null || now - mashT > SETTLED + REPLAY_LOCK) mashT = now;
});

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  now += dt;
  render();
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
render();
requestAnimationFrame(frame);
