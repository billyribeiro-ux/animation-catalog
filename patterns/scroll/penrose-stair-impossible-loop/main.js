/**
 * Penrose staircase: an isometric loop of four descending flights that closes exactly in
 * projection (the two return flights carry the same drop over a longer run, which is what
 * lets every flight descend yet the path return to its own start). Scroll walks a small
 * figure round the loop; the key light slides from cool slate to warm amber across the
 * climb, so the last frame arrives where the first began — one step lower, lit differently.
 * Pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ISO_A = 0.866;      // isometric x axis coefficient
const ISO_B = 0.5;        // isometric y axis coefficient
const TREAD = 3;          // tread depth in riser units
const FLIGHTS = [         // direction, step count, riser per step; return flights run longer
  { dir: [1, 0], n: 4, rs: 1.5 },
  { dir: [0, 1], n: 4, rs: 1.5 },
  { dir: [-1, 0], n: 12, rs: 0.5 },
  { dir: [0, -1], n: 12, rs: 0.5 },
];
const WIDTH = 6;          // stair width in riser units
const STEP_M = 0.175;     // metres per riser, for the readout
const LIGHT_SPAN = [0.12, 0.88]; // progress span of the cool-to-warm relight
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const posEl = document.querySelector('[data-pos]');
const riseEl = document.querySelector('[data-rise]');
const barEl = document.querySelector('[data-bar]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
const mixC = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

const ROMAN = ['I', 'II', 'III', 'IV'];
const TOTAL_STEPS = FLIGHTS.reduce((s, f) => s + f.n, 0);
const COOL = { top: [150, 160, 184], side: [108, 118, 140], riser: [72, 80, 100] };
const WARM = { top: [208, 176, 132], side: [156, 128, 96], riser: [108, 86, 62] };

// Build the stairs in plan units (z in risers).
const boxes = [];
const treads = [];
{
  let corner = [0, 0], z = 0;
  FLIGHTS.forEach((f, fi) => {
    const [dx, dy] = f.dir;
    const side = [-dy, dx];              // right of travel: the stair's outer face
    for (let k = 0; k < f.n; k++) {
      const a = k * TREAD, b = (k + 1) * TREAD;
      const zk = z - k * f.rs;
      const p0 = [corner[0] + dx * a, corner[1] + dy * a];
      const p1 = [corner[0] + dx * b, corner[1] + dy * b];
      const o0 = [p0[0] + side[0] * WIDTH, p0[1] + side[1] * WIDTH];
      const o1 = [p1[0] + side[0] * WIDTH, p1[1] + side[1] * WIDTH];
      boxes.push({
        top: [[p0, zk], [p1, zk], [o1, zk], [o0, zk]],
        riser: [[p1, zk], [o1, zk], [o1, zk - f.rs], [p1, zk - f.rs]],
        side: [[p0, zk], [p1, zk], [p1, zk - f.rs], [p0, zk - f.rs]],
        flight: fi, nosing: [p1, o1, zk],
      });
      treads.push({ c: [(p0[0] + o0[0]) / 2 + dx * TREAD / 2, (p0[1] + o0[1]) / 2 + dy * TREAD / 2], z: zk, flight: fi });
    }
    corner = [corner[0] + dx * f.n * TREAD, corner[1] + dy * f.n * TREAD];
    z -= f.n * f.rs;
  });
}
const landings = [];
{
  let corner = [0, 0], z = 0;
  FLIGHTS.forEach((f) => {
    z -= f.n * f.rs;
    corner = [corner[0] + f.dir[0] * f.n * TREAD, corner[1] + f.dir[1] * f.n * TREAD];
    landings.push({ c: corner, z });
  });
}
const centroid = [
  treads.reduce((s, t) => s + t.c[0], 0) / treads.length,
  treads.reduce((s, t) => s + t.c[1], 0) / treads.length,
];

let bounds = null;
let PAN = [0, 0];
let S_CUR = 1;
function projFactory(W, H) {
  if (!bounds) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const b of boxes) for (const [pt, z] of b.top) {
      const px = (pt[0] - pt[1]) * ISO_A, py = (pt[0] + pt[1]) * ISO_B - z;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    bounds = { x0, x1, y0, y1 };
  }
  const S = Math.min(W * 0.40 / (bounds.x1 - bounds.x0), H * 0.40 / (bounds.y1 - bounds.y0));
  S_CUR = S;
  const cx = W * 0.675 - ((bounds.x0 + bounds.x1) / 2) * S + PAN[0];
  const cy = H * 0.49 - ((bounds.y0 + bounds.y1) / 2) * S + PAN[1];
  return (x, y, z) => [cx + (x - y) * ISO_A * S, cy + (x + y) * ISO_B * S - z * S];
}

function poly(pts3, P, fill, stroke) {
  ctx.beginPath();
  pts3.forEach(([pt, z], i) => {
    const [x, y] = P(pt[0], pt[1], z);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function polyS(pts, fill, stroke) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

function faceColors(p, flight) {
  const t = smooth(LIGHT_SPAN[0], LIGHT_SPAN[1], p);
  const dim = [1, 0.94, 0.87, 0.8][flight];
  return {
    top: rgb(mixC(COOL.top, WARM.top, t).map((c) => c * dim)),
    side: rgb(mixC(COOL.side, WARM.side, t).map((c) => c * dim)),
    riser: rgb(mixC(COOL.riser, WARM.riser, t).map((c) => c * dim)),
    edge: `rgba(${Math.round(lerp(150, 232, t))}, ${Math.round(lerp(170, 163, t))}, ${Math.round(lerp(200, 76, t))}, 0.65)`,
  };
}

function draw(p) {
  const W = window.innerWidth, H = window.innerHeight;
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, W, H);

  // The camera drifts across the plate as the climb proceeds, so every framing differs
  PAN = [lerp(-40, 40, p), lerp(-44, 44, p)];

  // Isometric ground grid
  ctx.strokeStyle = 'rgba(210, 216, 230, 0.05)';
  ctx.lineWidth = 1;
  const S0 = Math.max(W, H);
  for (let k = -20; k < 20; k++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + k * 64 - S0, H / 2 + S0 * ISO_B); ctx.lineTo(W / 2 + k * 64 + S0, H / 2 - S0 * ISO_B);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W / 2 + k * 64 + S0, H / 2 + S0 * ISO_B); ctx.lineTo(W / 2 + k * 64 - S0, H / 2 - S0 * ISO_B);
    ctx.stroke();
  }

  const P = projFactory(W, H);
  const q = p * TOTAL_STEPS;

  // Progress ring around the study
  const rcx = W * 0.655, rcy = H * 0.49, rr = Math.min(W, H) * 0.34;
  ctx.setLineDash([4, 10]);
  ctx.strokeStyle = 'rgba(232, 163, 76, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(rcx, rcy, rr, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 2;
    ctx.strokeStyle = `rgba(232, 163, 76, ${q > (k * TOTAL_STEPS) / 4 - 0.01 ? 0.85 : 0.25})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(rcx + Math.cos(a) * (rr - 7), rcy + Math.sin(a) * (rr - 7));
    ctx.lineTo(rcx + Math.cos(a) * (rr + 7), rcy + Math.sin(a) * (rr + 7));
    ctx.stroke();
  }
  ctx.strokeStyle = '#e8a34c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(rcx, rcy, rr, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();

  // Soft ground shadow
  const sh = ctx.createRadialGradient(rcx, rcy + 30, 10, rcx, rcy + 30, W * 0.34);
  sh.addColorStop(0, 'rgba(4, 5, 8, 0.5)'); sh.addColorStop(1, 'rgba(4, 5, 8, 0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, W, H);

  // Painter order: far (small x+y+z) first
  const order = boxes.map((b, i) => ({ i, key: b.top[0][0][0] + b.top[0][0][1] + b.top[0][1] })).sort((a, b) => a.key - b.key);
  order.forEach(({ i }) => {
    const b = boxes[i];
    const col = faceColors(p, b.flight);
    poly(b.top, P, col.top, 'rgba(8, 10, 14, 0.55)');
    poly(b.side, P, col.side, 'rgba(8, 10, 14, 0.4)');
    poly(b.riser, P, col.riser, 'rgba(8, 10, 14, 0.4)');
    const [n1, n2, nz] = b.nosing;
    const e1 = P(n1[0], n1[1], nz), e2 = P(n2[0], n2[1], nz);
    ctx.strokeStyle = col.edge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e1[0], e1[1]); ctx.lineTo(e2[0], e2[1]); ctx.stroke();
  });

  // Landing slabs and their fold seams, drawn in as the figure passes each quarter
  landings.forEach((L, fi) => {
    const col = faceColors(p, fi);
    const hw = WIDTH * 0.62;
    const th = 1.4;
    const c = [
      [[L.c[0] - hw, L.c[1] - hw], L.z], [[L.c[0] + hw, L.c[1] - hw], L.z],
      [[L.c[0] + hw, L.c[1] + hw], L.z], [[L.c[0] - hw, L.c[1] + hw], L.z],
    ].map(([pt, z]) => ({ pt, z, s: P(pt[0], pt[1], z) }));
    polyS(c.map((k) => k.s), col.top, 'rgba(8, 10, 14, 0.55)');
    // Two visible slab sides: the edges around the screen-lowest corner
    let low = 0;
    c.forEach((k) => { if (k.s[1] > c[low].s[1]) low = c.indexOf(k); });
    const drop = th * S_CUR;
    [c[(low + 3) % 4], c[(low + 1) % 4]].forEach((n) => {
      polyS(
        [c[low].s, n.s, [n.s[0], n.s[1] + drop], [c[low].s[0], c[low].s[1] + drop]],
        col.side, 'rgba(8, 10, 14, 0.4)'
      );
    });
    const seamA = smooth(fi * (TOTAL_STEPS / 4) - 1.2, fi * (TOTAL_STEPS / 4) + 1.6, q);
    if (seamA > 0.02) {
      ctx.strokeStyle = `rgba(232, 163, 76, ${0.7 * seamA})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 6]);
      const m1 = P(L.c[0], L.c[1] - hw, L.z), m2 = P(L.c[0], L.c[1] + hw, L.z);
      ctx.beginPath(); ctx.moveTo(m1[0], m1[1]); ctx.lineTo(m2[0], m2[1]); ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  // Trail of the climb so far
  for (let j = 0; j < Math.floor(q); j++) {
    const t = treads[j];
    const [tx, ty] = P(t.c[0], t.c[1], t.z);
    ctx.fillStyle = `rgba(232, 163, 76, ${0.16 + 0.34 * (j / Math.max(1, q))})`;
    ctx.beginPath(); ctx.arc(tx, ty - 2, 2, 0, Math.PI * 2); ctx.fill();
  }

  // The figure
  const qi = Math.min(TOTAL_STEPS - 1, Math.floor(q));
  const qf = q - Math.floor(q);
  const a = treads[qi], b2 = treads[(qi + 1) % TOTAL_STEPS];
  const fx3 = lerp(a.c[0], b2.c[0], qf), fy3 = lerp(a.c[1], b2.c[1], qf), fz = lerp(a.z, b2.z, qf);
  const [fx, fy] = P(fx3, fy3, fz);
  const u = Math.min(W, H) * 0.014;
  ctx.fillStyle = 'rgba(6, 8, 12, 0.55)';
  ctx.beginPath(); ctx.ellipse(fx, fy, 2.6 * u, 0.9 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0b0e13'; ctx.lineWidth = 1.1 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx - 0.8 * u, fy); ctx.lineTo(fx - 0.55 * u, fy - 2.3 * u); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx + 0.8 * u, fy); ctx.lineTo(fx + 0.55 * u, fy - 2.3 * u); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(fx - 1 * u, fy - 4.8 * u, 2 * u, 2.7 * u, 0.8 * u); ctx.fillStyle = '#0b0e13'; ctx.fill();
  ctx.beginPath(); ctx.arc(fx, fy - 5.8 * u, 0.95 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(232, 163, 76, 0.9)';
  ctx.lineWidth = 0.55 * u;
  ctx.beginPath(); ctx.arc(fx, fy - 5.8 * u, 0.95 * u, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();

  // Quarter markers, lighting up as the figure passes
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  FLIGHTS.forEach((f, fi) => {
    const mid = treads[Math.min(TOTAL_STEPS - 1, Math.floor((fi + 0.5) * TOTAL_STEPS / 4))];
    const ox = mid.c[0] - centroid[0], oy = mid.c[1] - centroid[1];
    const len = Math.hypot(ox, oy) || 1;
    const passed = q > fi * TOTAL_STEPS / 4 - 0.5;
    const [ux, my] = P(mid.c[0] + (ox / len) * (WIDTH * 2.4), mid.c[1] + (oy / len) * (WIDTH * 2.4), mid.z);
    const mx = Math.max(ux, W * 0.06 + 488); // keep the numerals clear of the copy column
    ctx.fillStyle = 'rgba(13, 16, 22, 0.85)';
    ctx.beginPath(); ctx.roundRect(mx - 16, my - 11, 32, 18, 4); ctx.fill();
    ctx.fillStyle = `rgba(232, 163, 76, ${passed ? 0.95 : 0.4})`;
    ctx.fillText(ROMAN[fi], mx, my + 2);
  });
  ctx.textAlign = 'left';

  const vig = ctx.createRadialGradient(rcx, rcy, Math.min(W, H) * 0.36, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(8, 10, 14, 0)'); vig.addColorStop(1, 'rgba(8, 10, 14, 0.55)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

const state = { p: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(state.p);
  updateHud();
}

function updateHud() {
  const q = state.p * TOTAL_STEPS;
  const flight = ROMAN[Math.min(3, Math.floor(q / (TOTAL_STEPS / 4)))];
  posEl.textContent = `Flight ${flight} · step ${Math.floor(q)} of ${TOTAL_STEPS}`;
  let drop = 0;
  for (let j = 0; j < Math.floor(q); j++) {
    let acc = 0;
    for (const f of FLIGHTS) { if (j < acc + f.n) { drop += f.rs; break; } acc += f.n; }
  }
  riseEl.textContent = `net −${(drop * STEP_M).toFixed(2)} m`;
  barEl.style.transform = `scaleX(${state.p})`;
}

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, {
  p: 1, ease: 'none', duration: 1,
  onUpdate: () => { draw(state.p); updateHud(); },
}, 0);

window.addEventListener('resize', resize);
resize();
