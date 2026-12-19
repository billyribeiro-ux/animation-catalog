/**
 * Petri colony culture develop. A photograph is never printed on the plate: colonies seed
 * across the agar as specks, bloom to the density the picture asks for (living halftone),
 * hold as the fixed culture, then a wash sweeps the dish clean before the culture reseeds.
 * Every readout on the page is derived from what is actually drawn.
 *
 * The picture itself is drawn in code: a moth authored from mirrored shapes (body, head,
 * two pairs of wings, antennae) mapped straight onto the dish. Each colony's full radius
 * follows the tone at its point — the body and wing roots are darkest, the wing tips
 * almost bare — and is sized to the true halftone neighbour spacing, so a full-tone colony
 * merges with its neighbours. Births run darkest first, so the culture develops the moth:
 * body and wing roots fill in first, the pale wing margins last.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.4;          // seconds for one seed-bloom-fix-wash-reseed cycle
const SEED_END = 1.0;      // specks fully seeded by this time
const BLOOM_START = 0.85;  // darkest colony starts to swell
const BLOOM_SPREAD = 2.12; // seconds over which colony births spread, darkest first
const BLOOM_DUR = 0.8;     // seconds for one colony to reach its full radius
const FULL_UNTIL = 4.9;    // the fixed culture holds until this time
const WASH_END = 5.9;      // the wash sweep finishes here
const CLEAN_END = 6.8;     // clean plate holds until this time, then specks return
const GRID = 20;           // halftone grid divisions across the dish diameter
const FULLR_K = 0.78;      // full-tone colony radius, in neighbour spacings
const INK_FLOOR = 0.05;    // tone below this stays a bare speck
const INK_GAMMA = 1.15;    // tone-to-radius response
const RANK_P = 0.32;       // bloom order curve: keeps midtones behind the shadows
const RANK_JIT = 0.07;     // small jitter so the develop front stays organic
const TAU = Math.PI * 2;
// ---------------------------------------------------------------------------------------------

// --- The picture ------------------------------------------------------------------------------
// A moth, authored from mirrored shapes in dish coordinates (nx is mirrored, so each wing
// polygon is drawn once and flies on both sides). Tone is darkest at the body and wing
// roots and falls along each wing toward its tip, so the halftone reads as a photograph.

function flattenPoly(segs) {
  const pts = [];
  let px = 0;
  let py = 0;
  for (const s of segs) {
    if (s[0] === 'M' || s[0] === 'L') {
      px = s[1];
      py = s[2];
      pts.push([px, py]);
      continue;
    }
    const c1x = s[1];
    const c1y = s[2];
    const ex = s[3];
    const ey = s[4];
    for (let m = 1; m <= 12; m++) {
      const u = m / 12;
      const v = 1 - u;
      pts.push([v * v * px + 2 * v * u * c1x + u * u * ex, v * v * py + 2 * v * u * c1y + u * u * ey]);
    }
    px = ex;
    py = ey;
  }
  pts.push([pts[0][0], pts[0][1]]);
  return pts;
}

function insidePoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function curvePoints(x0, y0, cx, cy, x1, y1, n) {
  const pts = [];
  for (let m = 0; m <= n; m++) {
    const u = m / n;
    const v = 1 - u;
    pts.push([v * v * x0 + 2 * v * u * cx + u * u * x1, v * v * y0 + 2 * v * u * cy + u * u * y1]);
  }
  return pts;
}

function distToPolyline(pts, x, y) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const dx = xj - xi;
    const dy = yj - yi;
    const l2 = dx * dx + dy * dy;
    let u = l2 ? ((x - xi) * dx + (y - yi) * dy) / l2 : 0;
    u = Math.max(0, Math.min(1, u));
    const d = Math.hypot(x - (xi + u * dx), y - (yi + u * dy));
    if (d < best) best = d;
  }
  return best;
}

function gradT(x, y, gx, gy, vx, vy) {
  const l2 = vx * vx + vy * vy;
  return Math.max(0, Math.min(1, ((x - gx) * vx + (y - gy) * vy) / l2));
}

// Right-hand wing outlines; mirrored by testing |nx|.
const UPPER_WING = flattenPoly([
  ['M', 0.05, -0.28],
  ['Q', 0.42, -0.60, 0.88, -0.42],   // leading edge to the apex
  ['Q', 0.86, -0.20, 0.72, -0.02],   // outer margin
  ['Q', 0.50, 0.06, 0.30, 0.06],     // trailing edge
  ['L', 0.08, -0.04],
]);
const LOWER_WING = flattenPoly([
  ['M', 0.06, 0.14],
  ['Q', 0.30, 0.30, 0.55, 0.50],     // leading edge to the tip
  ['Q', 0.56, 0.62, 0.44, 0.66],     // rounded margin
  ['Q', 0.24, 0.55, 0.10, 0.40],     // trailing edge
]);
const ANTENNA = curvePoints(0.02, -0.63, 0.16, -0.84, 0.36, -0.88, 14);
const BODY = { cx: 0.0, cy: 0.04, rx: 0.085, ry: 0.56 };
const HEAD = { cx: 0.0, cy: -0.58, r: 0.075 };

function subjectInk(nx, ny) {
  const ax = Math.abs(nx);
  if (distToPolyline(ANTENNA, ax, ny) < 0.028) return 0.8;
  if (insidePoly(UPPER_WING, ax, ny)) return 0.92 - 0.30 * gradT(ax, ny, 0.06, -0.26, 0.80, -0.14);
  if (insidePoly(LOWER_WING, ax, ny)) return 0.80 - 0.34 * gradT(ax, ny, 0.06, 0.14, 0.48, 0.36);
  if (Math.hypot((ax - BODY.cx) / BODY.rx, (ny - BODY.cy) / BODY.ry) < 1) return 0.97;
  if (Math.hypot(ax - HEAD.cx, ny - HEAD.cy) < HEAD.r) return 0.95;
  // Faint agar tone away from the picture: specks that never really bloom.
  const d = Math.hypot(nx, ny);
  return 0.05 + 0.09 * Math.pow(Math.max(0, 1 - d / 0.92), 1.5);
}

// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const countEl = document.querySelector('[data-count]');
const coverageEl = document.querySelector('[data-coverage]');
const clockEl = document.querySelector('[data-clock]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let R = 100;
let cx = 0;
let cy = 0;
let cell = 12;
let seedR = 1.4;
let dishLayer = null;
let t0 = null;

let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const colonies = [];

function styleColony(c) {
  const l = Math.round(40 - c.dk * 17);
  c.fill = `hsl(43, 30%, ${l}%)`;
  c.rim = `hsl(38, 36%, ${Math.max(8, l - 15)}%)`;
}

function buildColonies() {
  colonies.length = 0;
  const step = 2 / GRID;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const nx = -1 + (i + 0.5) * step + (rand() - 0.5) * step * 0.5;
      const ny = -1 + (j + 0.5) * step + (rand() - 0.5) * step * 0.5;
      if (Math.hypot(nx, ny) > 0.965) continue;
      const c = {
        nx,
        ny,
        jit: rand(),
        dk: 0.4,
        ink: 0.4,
        rank: 0.5,
        fill: '',
        rim: '',
        r: 0,
      };
      c.dk = subjectInk(nx, ny);
      c.ink = Math.max(0, Math.min(1, (c.dk - INK_FLOOR) / (1 - INK_FLOOR)));
      c.rank = Math.max(0, Math.min(1, Math.pow(1 - c.ink, RANK_P) * (1 - RANK_JIT) + c.jit * RANK_JIT));
      styleColony(c);
      colonies.push(c);
    }
  }
}

function applyRadii() {
  // cell is the true distance between halftone neighbours, so a colony at full tone is big
  // enough to merge with its neighbours and the fixed culture can carry the picture.
  const fullR = cell * FULLR_K;
  for (const c of colonies) {
    c.tr = seedR + (fullR - seedR) * (c.ink ** INK_GAMMA);
  }
}

function buildDish() {
  dishLayer = document.createElement('canvas');
  dishLayer.width = Math.round(W * DPR);
  dishLayer.height = Math.round(H * DPR);
  const g = dishLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Bench.
  g.fillStyle = '#f2eee3';
  g.fillRect(0, 0, W, H);
  const vg = g.createRadialGradient(W * 0.6, H * 0.45, Math.min(W, H) * 0.2, W * 0.6, H * 0.5, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(255, 253, 246, 0.75)');
  vg.addColorStop(1, 'rgba(196, 186, 160, 0.5)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);

  // Bench mat under the dish.
  g.beginPath();
  g.roundRect(cx - R * 1.32, cy - R * 1.26, R * 2.64, R * 2.52, 16);
  g.fillStyle = '#ece6d4';
  g.fill();
  g.strokeStyle = '#ddd4bc';
  g.lineWidth = 1;
  g.stroke();

  // Soft fake shadow (three stacked ellipses, no blur filter).
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.ellipse(cx, cy + R * 0.07 + k * 3, R * (1.02 + k * 0.02), R * (0.98 + k * 0.02), 0, 0, TAU);
    g.fillStyle = `rgba(74, 60, 30, ${0.1 - k * 0.03})`;
    g.fill();
  }

  // Agar disc.
  const ag = g.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
  ag.addColorStop(0, '#f1ebd7');
  ag.addColorStop(0.75, '#e9e2c8');
  ag.addColorStop(1, '#d9d1b0');
  g.beginPath();
  g.arc(cx, cy, R, 0, TAU);
  g.fillStyle = ag;
  g.fill();

  // Agar texture: faint blotches and pour rings, clipped to the dish.
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, TAU);
  g.clip();
  for (let i = 0; i < 46; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * R * 0.9;
    g.beginPath();
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.06 + rand() * 0.22), 0, TAU);
    g.fillStyle = rand() < 0.5 ? 'rgba(140, 120, 60, 0.05)' : 'rgba(110, 130, 70, 0.045)';
    g.fill();
  }
  for (const rr of [0.32, 0.58, 0.8]) {
    g.beginPath();
    g.arc(cx, cy, R * rr, 0, TAU);
    g.strokeStyle = 'rgba(120, 105, 60, 0.06)';
    g.lineWidth = 8;
    g.stroke();
  }
  g.restore();

  // Glass wall.
  g.beginPath();
  g.arc(cx, cy, R + 5, 0, TAU);
  g.strokeStyle = '#cfc7ac';
  g.lineWidth = 9;
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, R + 9.5, 0, TAU);
  g.strokeStyle = 'rgba(120, 110, 80, 0.35)';
  g.lineWidth = 1.5;
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, R + 2, Math.PI * 1.05, Math.PI * 1.45);
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, R - 3, Math.PI * 0.15, Math.PI * 0.55);
  g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  g.lineWidth = 2;
  g.stroke();
}

function layout() {
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.68;
  cy = H * 0.52;
  R = Math.max(40, Math.min(W * 0.3, H * 0.42));
  cell = (2 * R) / GRID; // halftone neighbour spacing across the grid
  seedR = Math.max(1.1, cell * 0.05);
  applyRadii();
  buildDish();
}

function phaseName(t) {
  if (t < SEED_END) return 'SEEDED';
  if (t < BLOOM_START + BLOOM_SPREAD + BLOOM_DUR) return 'BLOOMING';
  if (t < FULL_UNTIL) return 'CULTURE FIXED';
  if (t < WASH_END) return 'WASHING';
  if (t < CLEAN_END) return 'CLEAN PLATE';
  return 'RESEEDING';
}

function render(nowMs) {
  const t = t0 === null ? 0.35 : ((nowMs - t0) / 1000) % LOOP;
  const afterWash = t >= WASH_END;
  const washing = t > FULL_UNTIL && !afterWash;
  const bandN = -1.3 + 2.6 * Math.max(0, Math.min(1.2, (t - FULL_UNTIL) / (WASH_END - FULL_UNTIL)));
  const speckAlpha = afterWash
    ? (t < CLEAN_END ? 0 : Math.min(1, (t - CLEAN_END) / (LOOP - CLEAN_END)))
    : Math.min(1, t / SEED_END);

  let count = 0;
  let area = 0;

  ctx.drawImage(dishLayer, 0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, 0, TAU);
  ctx.clip();

  for (const c of colonies) {
    const px = cx + c.nx * R;
    const py = cy + c.ny * R;
    let r = seedR;
    if (!afterWash) {
      const birth = BLOOM_START + BLOOM_SPREAD * c.rank;
      const age = t - birth;
      if (age > 0) {
        const g = Math.min(1, age / BLOOM_DUR);
        r = seedR + (c.tr - seedR) * (g * g * (3 - 2 * g));
      }
      if (washing) {
        const wp = Math.max(0, Math.min(1, (bandN - c.nx) / 0.22));
        r *= 1 - wp;
      }
    }
    c.r = r;
    if (r > seedR * 1.35 && !afterWash) count++;
    area += r * r;
    if (r < 0.3 || speckAlpha <= 0.01) continue;
    ctx.globalAlpha = speckAlpha;
    ctx.fillStyle = c.fill;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
    if (r > 2.4) {
      ctx.strokeStyle = c.rim;
      ctx.lineWidth = Math.max(0.9, r * 0.16);
      ctx.beginPath();
      ctx.arc(px, py, r * 0.94, 0, TAU);
      ctx.stroke();
      if (r > cell * 0.5) {
        ctx.globalAlpha = speckAlpha * 0.35;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.55, 0, TAU);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;

  // The wash: a rinse band sweeping across the dish.
  if (t > FULL_UNTIL && t < WASH_END + 0.35) {
    const bx = cx + bandN * R;
    const ramp = Math.min(1, (t - FULL_UNTIL) / 0.18) * Math.max(0, Math.min(1, (WASH_END + 0.3 - t) / 0.25));
    const grad = ctx.createLinearGradient(bx - R * 0.4, 0, bx + R * 0.4, 0);
    grad.addColorStop(0, 'rgba(250, 248, 238, 0)');
    grad.addColorStop(0.55, `rgba(250, 248, 238, ${0.34 * ramp})`);
    grad.addColorStop(0.82, `rgba(255, 255, 255, ${0.5 * ramp})`);
    grad.addColorStop(1, 'rgba(250, 248, 238, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx - R * 0.4, cy - R, R * 0.8, R * 2);
  }
  ctx.restore();

  const coverage = Math.min(99, Math.round((area / (R * R)) * 100));
  phaseEl.textContent = phaseName(t);
  countEl.textContent = String(count);
  coverageEl.textContent = coverage + '%';
  clockEl.textContent = t.toFixed(1).padStart(4, '0') + 's';
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);

buildColonies();
layout();
render(0);
requestAnimationFrame(frame);

// The clock zero latches once the page's fonts are ready, so the capture times land on the
// planned stages of the loop. The picture is drawn in code, so nothing else needs loading.
document.fonts.ready.then(() => {
  t0 = performance.now();
});
