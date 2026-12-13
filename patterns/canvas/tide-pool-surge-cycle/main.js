/**
 * Tide pool surge cycle. One rocky pool lives out an intertidal cycle as a pure function of a
 * clock: the surge rises and overtops the granite rim (foam wash, spill streams, wet sheen),
 * the deep water lets the anemones open their feeding crowns, then the pool drains, the
 * anemones fold, the barnacle opercular plates shut and the tide returns. Every stage reads
 * off t, so the cycle loops and seeks without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12; // seconds for one intertidal cycle
const RISE_END = 1.2; // surge reaches the rim
const OVERFLOW_END = 4.6; // brimming plateau: foam wash and spills
const SETTLE_END = 5.2; // surge recedes into the basin
const DEEP_END = 7.8; // feeding bloom ends, drain begins
const DRAIN_END = 8.6; // pool empty
const RESET_START = 11.2; // tide returns and lifts the level again
const DESIGN_W = 1280;
const DESIGN_H = 720;
const POOL = { x: 850, y: 420, rx: 430, ry: 285 };
const SPILLS = [0.6, 2.2, 2.9]; // rim angles that pour outward
const ANEMONE_SPOTS = [[770, 350, 40], [990, 500, 34], [700, 520, 28], [1060, 360, 30]];
const MOTES = 64;
const FOAM = 96;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const frac = (x) => x - Math.floor(x);

let seed = 41;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const pctEl = document.querySelector('[data-pct]');
const gaugeEl = document.querySelector('[data-gauge]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;

// ---- static scene data (built once) ----
const anemones = ANEMONE_SPOTS.map(([x, y, r], i) => ({ x, y, r, ph: i * 2.4, rot: frac(i * 0.37) * TAU, tent: 20 + i * 3 }));
const floorShells = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * TAU + 0.19;
  floorShells.push({ x: POOL.x + Math.cos(a) * POOL.rx * 0.8, y: POOL.y + Math.sin(a) * POOL.ry * 0.8, r: 5 + rnd() * 4, ph: rnd() * TAU });
}
const rockShells = [];
[[1175, 95, 9], [190, 645, 8], [1215, 612, 6]].forEach(([cx, cy, n]) => {
  for (let i = 0; i < n; i++) rockShells.push({ x: cx + (rnd() - 0.5) * 120, y: cy + (rnd() - 0.5) * 60, r: 4.5 + rnd() * 4, ph: rnd() * TAU });
});
const limpets = [[250, 620], [1120, 150], [80, 480]];
const kelp = [
  { x: 1238, y: 74, len: 88, ang: 2.35, ph: 0.4 },
  { x: 38, y: 432, len: 108, ang: -0.62, ph: 2.1 },
  { x: 612, y: 706, len: 64, ang: -1.85, ph: 4.2 },
];
const puddles = [[250, 552, 90, 24], [1180, 652, 70, 18], [622, 96, 66, 16]];
const pebbles = [];
for (let i = 0; i < 10; i++) {
  const x = 60 + rnd() * 1160;
  const y = 60 + rnd() * 600;
  const inPool = (((x - POOL.x) / (POOL.rx + 30)) ** 2 + ((y - POOL.y) / (POOL.ry + 30)) ** 2) < 1;
  if (!inPool && !(x < 600 && y < 390)) pebbles.push({ x, y, r: 4 + rnd() * 7, tone: rnd() });
}
const damps = [];
for (let i = 0; i < 8; i++) {
  const x = 80 + rnd() * 1120;
  const y = 60 + rnd() * 600;
  if (!(x < 600 && y < 390)) damps.push({ x, y, rx: 60 + rnd() * 120, ry: 30 + rnd() * 46 });
}
const sand = [[700, 470, 90, 26], [950, 350, 80, 22], [860, 560, 70, 20]];
const floorPebbles = [[620, 430], [780, 300], [1010, 430], [900, 590], [1105, 470], [715, 350]];
const caustics = [];
for (let i = 0; i < 26; i++) {
  const a = rnd() * TAU;
  const rr = Math.sqrt(rnd());
  caustics.push({ ux: Math.cos(a) * rr * 0.92, uy: Math.sin(a) * rr * 0.88, r: 12 + rnd() * 26, ph: rnd() * TAU, sp: 0.5 + rnd() });
}
const motes = [];
for (let i = 0; i < MOTES; i++) {
  const a = rnd() * TAU;
  const rr = Math.sqrt(rnd());
  motes.push({ ux: Math.cos(a) * rr, uy: Math.sin(a) * rr * 0.9, r: 1 + rnd() * 1.6, ph: rnd() * TAU, sp: 0.4 + rnd() * 0.8 });
}
const foam = [];
for (let i = 0; i < FOAM; i++) {
  foam.push({ a: rnd() * TAU, r: 2 + rnd() * 4.5, sp: (rnd() * 0.5 + 0.2) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * TAU, out: rnd() * 10 });
}

// Granite speckle, drawn once to a small offscreen canvas.
const speckle = document.createElement('canvas');
speckle.width = 480;
speckle.height = 270;
{
  const sctx = speckle.getContext('2d');
  for (let i = 0; i < 2800; i++) {
    sctx.fillStyle = rnd() < 0.5 ? 'rgba(226, 232, 218, 0.05)' : 'rgba(8, 12, 8, 0.06)';
    sctx.fillRect(rnd() * 480, rnd() * 270, 1.4, 1.4);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W / DESIGN_W, H / DESIGN_H);
}

function tide(t) {
  if (t < RISE_END) return lerp(0.62, 1.12, smooth(t / RISE_END));
  if (t < OVERFLOW_END) return 1.12 + Math.sin(t * 2.1) * 0.014;
  if (t < SETTLE_END) return lerp(1.12, 0.85, smooth((t - OVERFLOW_END) / (SETTLE_END - OVERFLOW_END)));
  if (t < DEEP_END) return 0.85 + Math.sin(t * 1.7) * 0.01;
  if (t < DRAIN_END) return lerp(0.85, 0.22, smooth((t - DEEP_END) / (DRAIN_END - DEEP_END)));
  if (t < RESET_START) return 0.22 + Math.sin(t * 1.3) * 0.007;
  return lerp(0.22, 0.62, smooth((t - RESET_START) / (LOOP - RESET_START)));
}

function stageName(t) {
  if (t < RISE_END) return 'surge rising';
  if (t < OVERFLOW_END) return 'surge · overflow';
  if (t < SETTLE_END) return 'setting levels';
  if (t < DEEP_END) return 'feeding bloom';
  if (t < DRAIN_END) return 'draining';
  if (t < RESET_START) return 'pool exposed';
  return 'tide returning';
}

function drawBarnacle(b, open, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.beginPath();
  ctx.ellipse(0, 1, b.r, b.r * 0.78, 0, 0, TAU);
  ctx.fillStyle = '#b3ad9e';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -b.r * 0.14, b.r * 0.8, b.r * 0.6, 0, 0, TAU);
  ctx.fillStyle = '#d2cdc0';
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 84, 74, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * b.r * 0.15, -b.r * 0.14 + Math.sin(a) * b.r * 0.1);
    ctx.lineTo(Math.cos(a) * b.r * 0.76, -b.r * 0.14 + Math.sin(a) * b.r * 0.56);
    ctx.stroke();
  }
  if (open > 0.35) {
    ctx.beginPath();
    ctx.ellipse(0, -b.r * 0.14, b.r * 0.34, b.r * 0.26, 0, 0, TAU);
    ctx.fillStyle = '#26231c';
    ctx.fill();
    if (open > 0.7) {
      ctx.strokeStyle = 'rgba(230, 224, 204, 0.85)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + t * 0.8 + b.ph;
        ctx.beginPath();
        ctx.arc(0, -b.r * 0.14, b.r * 0.52, a, a + 1.1);
        ctx.stroke();
      }
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -b.r * 0.14, b.r * 0.4, b.r * 0.3, 0, 0, TAU);
    ctx.fillStyle = '#c3bdae';
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 70, 60, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.36, -b.r * 0.14);
    ctx.lineTo(b.r * 0.36, -b.r * 0.14);
    ctx.moveTo(0, -b.r * 0.42);
    ctx.lineTo(0, b.r * 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAnemone(a, open, t, wet) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot * 0.3 + Math.sin(t * 1.5 + a.ph) * 0.1 * open);
  if (open < 0.05) {
    ctx.beginPath();
    ctx.ellipse(0, 2, a.r * 0.66, a.r * 0.44, 0, 0, TAU);
    ctx.fillStyle = wet ? '#544a42' : '#6b5f54';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -a.r * 0.1, a.r * 0.42, a.r * 0.24, 0, 0, TAU);
    ctx.fillStyle = wet ? '#665a50' : '#7d6e60';
    ctx.fill();
    ctx.strokeStyle = 'rgba(48, 42, 36, 0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const px = (i - 1.5) * a.r * 0.28;
      ctx.beginPath();
      ctx.moveTo(px, a.r * 0.3);
      ctx.lineTo(px * 0.6, -a.r * 0.3);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 3, a.r * 0.6, a.r * 0.3, 0, 0, TAU);
    ctx.fillStyle = wet ? '#4c443c' : '#5d5148';
    ctx.fill();
    const N = a.tent;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU + Math.sin(t * 0.7 + i) * 0.05;
      const L = a.r * (0.45 + 0.6 * open) * (0.8 + 0.4 * frac(i * 0.61));
      const tx = Math.cos(ang) * L + Math.sin(t * 2.1 + i * 1.7) * 4 * open;
      const ty = Math.sin(ang) * L * 0.72 + Math.cos(t * 1.9 + i * 2.3) * 3 * open;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * a.r * 0.18, 3 + Math.sin(ang) * a.r * 0.13);
      ctx.quadraticCurveTo(Math.cos(ang) * L * 0.5, 3 + Math.sin(ang) * L * 0.36, tx, ty);
      ctx.strokeStyle = wet ? 'rgba(216, 152, 140, 0.85)' : 'rgba(168, 116, 104, 0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty, 1.8, 0, TAU);
      ctx.fillStyle = wet ? '#f4cdbd' : '#cfa093';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, a.r * 0.24, a.r * 0.16, 0, 0, TAU);
    ctx.fillStyle = wet ? '#b4685e' : '#96615a';
    ctx.fill();
  }
  ctx.restore();
}

let lastLabel = '';
function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const f = tide(t);
  const open = clamp((f - 0.55) / 0.18, 0, 1);
  const bOpen = clamp((f - 0.32) / 0.16, 0, 1);
  const over = clamp((f - 1.005) / 0.05, 0, 1);
  const chop = (t < 1.3 ? 1 - t / 1.3 : 0) + (t > RESET_START ? smooth((t - RESET_START) / (LOOP - RESET_START)) : 0);
  const wet = f > 0.5;

  const label = stageName(t);
  const pct = Math.round(f * 100);
  if (label + pct !== lastLabel) {
    lastLabel = label + pct;
    stateEl.textContent = label;
    pctEl.textContent = pct + '%';
  }
  gaugeEl.style.transform = 'scaleX(' + clamp(f, 0, 1).toFixed(3) + ')';

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(S, S);
  ctx.translate(-DESIGN_W / 2, -DESIGN_H / 2);

  // Wet granite shelf.
  const g = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
  g.addColorStop(0, '#454b42');
  g.addColorStop(0.55, '#3b4038');
  g.addColorStop(1, '#2d322a');
  ctx.fillStyle = g;
  ctx.fillRect(-60, -60, DESIGN_W + 120, DESIGN_H + 120);
  ctx.fillStyle = 'rgba(20, 26, 20, 0.14)';
  for (const d of damps) {
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.rx, d.ry, 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 0.6;
  ctx.drawImage(speckle, 0, 0, DESIGN_W, DESIGN_H);
  ctx.globalAlpha = 1;

  // Dry-rock dressing: puddles, kelp ribbons, pebbles, shell clusters, limpets.
  for (const [px, py, prx, pry] of puddles) {
    ctx.beginPath();
    ctx.ellipse(px + Math.sin(t * 0.8 + px) * 2, py, prx, pry, 0, 0, TAU);
    ctx.fillStyle = 'rgba(128, 158, 140, 0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 26, 20, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (const k of kelp) {
    const sw = Math.sin(t * 0.7 + k.ph) * 4;
    const tx = k.x + Math.cos(k.ang) * k.len + sw * 1.6;
    const ty = k.y + Math.sin(k.ang) * k.len;
    ctx.strokeStyle = '#243418';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(k.x, k.y);
    ctx.quadraticCurveTo(k.x + Math.cos(k.ang) * k.len * 0.5 + sw, k.y + Math.sin(k.ang) * k.len * 0.5, tx, ty);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, TAU);
    ctx.fillStyle = '#3c521e';
    ctx.fill();
  }
  for (const p of pebbles) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.75, p.tone, 0, TAU);
    ctx.fillStyle = p.tone < 0.5 ? '#565b52' : '#4b5048';
    ctx.fill();
  }
  for (const b of rockShells) drawBarnacle(b, 0, t);
  for (const [lx, ly] of limpets) {
    ctx.beginPath();
    ctx.ellipse(lx, ly, 10, 7, 0.2, 0, TAU);
    ctx.fillStyle = '#878e82';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 46, 40, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(lx - 6, ly - 1);
    ctx.lineTo(lx + 5, ly + 1);
    ctx.stroke();
  }

  // The basin: raised rim, floor, sand and floor stones.
  ctx.beginPath();
  ctx.ellipse(POOL.x, POOL.y, POOL.rx + 18, POOL.ry + 18, 0, 0, TAU);
  ctx.fillStyle = '#596050';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 24, 20, 0.4)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(POOL.x, POOL.y, POOL.rx + 18, POOL.ry + 18, 0, -2.7, -0.4);
  ctx.strokeStyle = 'rgba(132, 140, 124, 0.7)';
  ctx.lineWidth = 5;
  ctx.stroke();
  const fg = ctx.createRadialGradient(POOL.x, POOL.y - 40, 40, POOL.x, POOL.y, POOL.rx);
  fg.addColorStop(0, '#2e332c');
  fg.addColorStop(1, '#1e221c');
  ctx.beginPath();
  ctx.ellipse(POOL.x, POOL.y, POOL.rx, POOL.ry, 0, 0, TAU);
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 13, 10, 0.5)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.ellipse(POOL.x, POOL.y, POOL.rx - 8, POOL.ry - 8, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90, 82, 62, 0.4)';
  for (const [sx, sy, srx, sry] of sand) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, srx, sry, 0.4, 0, TAU);
    ctx.fill();
  }
  for (const [px, py] of floorPebbles) {
    ctx.beginPath();
    ctx.ellipse(px, py, 7, 5, 0.5, 0, TAU);
    ctx.fillStyle = '#4b5048';
    ctx.fill();
  }

  // Barnacles on the basin floor, opening to feed when the water covers them.
  for (const b of floorShells) drawBarnacle(b, bOpen, t);

  // The water body.
  if (f > 0.03) {
    const wf = clamp(f, 0, 1);
    const wx = POOL.rx * (0.3 + 0.7 * wf) + Math.sin(t * 1.7) * 3;
    const wy = POOL.ry * (0.3 + 0.7 * wf) + Math.cos(t * 1.3) * 2;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(POOL.x, POOL.y, POOL.rx - 4, POOL.ry - 4, 0, 0, TAU);
    ctx.clip();
    const wg = ctx.createRadialGradient(POOL.x - wx * 0.25, POOL.y - wy * 0.3, wx * 0.15, POOL.x, POOL.y, Math.max(wx, wy) * 1.05);
    wg.addColorStop(0, 'rgba(64, 128, 106, 0.64)');
    wg.addColorStop(0.6, 'rgba(30, 82, 66, 0.74)');
    wg.addColorStop(1, 'rgba(10, 38, 30, 0.86)');
    ctx.beginPath();
    ctx.ellipse(POOL.x, POOL.y + Math.sin(t * 0.9) * 2, wx, wy, 0, 0, TAU);
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(198, 244, 216, 1)';
    for (const c of caustics) {
      const cx = POOL.x + c.ux * wx + Math.sin(t * 0.6 * c.sp + c.ph) * 9;
      const cy = POOL.y + c.uy * wy + Math.cos(t * 0.5 * c.sp + c.ph) * 6;
      ctx.globalAlpha = 0.1 + 0.07 * Math.sin(t * 1.4 + c.ph);
      ctx.beginPath();
      ctx.arc(cx, cy, c.r, c.ph + t * 0.2, c.ph + t * 0.2 + 1.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(POOL.x, POOL.y, wx, wy, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(158, 226, 188, 0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Plankton motes and slow ripple rings while the pool is deep and feeding.
  if (open > 0.05) {
    for (const m of motes) {
      const mx = POOL.x + m.ux * 0.9 * (POOL.rx * 0.9) + Math.sin(t * m.sp + m.ph) * 14;
      const my = POOL.y + m.uy * 0.85 * (POOL.ry * 0.9) + Math.cos(t * m.sp * 0.8 + m.ph) * 9;
      ctx.globalAlpha = clamp(open * (0.3 + 0.25 * Math.sin(t * 2 + m.ph)), 0, 1);
      ctx.fillStyle = '#d6ecd9';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(214, 240, 222, 1)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 2; k++) {
      const a = anemones[k];
      const ring = frac(t * 0.32 + k * 0.5);
      ctx.globalAlpha = (1 - ring) * 0.22 * open;
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 6, 16 + ring * 90, (16 + ring * 90) * 0.5, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Anemone crowns, drawn over the water so they read through it.
  for (const a of anemones) drawAnemone(a, open, t, wet);

  // Chop while the surge is moving in.
  if (chop > 0.02) {
    ctx.strokeStyle = '#dff0e2';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const b = foam[i];
      const px = POOL.x + Math.cos(b.a) * (POOL.rx - 14) + Math.sin(t * 6 + b.ph) * 6;
      const py = POOL.y + Math.sin(b.a) * (POOL.ry - 12);
      ctx.globalAlpha = clamp(chop * (0.15 + 0.2 * Math.sin(t * 5 + b.ph)), 0, 1);
      ctx.beginPath();
      ctx.arc(px, py, 5 + b.r, 0.3, 2.4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Overflow: wet sheen on the rock, foam riding the rim, spill streams pouring out.
  if (over > 0) {
    ctx.globalAlpha = over * 0.5;
    ctx.strokeStyle = 'rgba(16, 22, 16, 1)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.ellipse(POOL.x, POOL.y, POOL.rx + 40, POOL.ry + 34, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#eef5ec';
    for (const b of foam) {
      const a = b.a + t * b.sp * 0.35;
      const rr = over * b.out * 0.25;
      const px = POOL.x + Math.cos(a) * (POOL.rx + 6 + rr * 6);
      const py = POOL.y + Math.sin(a) * (POOL.ry + 5 + rr * 5);
      const tw = 0.5 + 0.5 * Math.sin(t * 3.1 + b.ph);
      ctx.globalAlpha = clamp(over * (0.25 + 0.45 * tw), 0, 1);
      ctx.beginPath();
      ctx.arc(px, py, b.r * (0.6 + 0.5 * tw), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const sa of SPILLS) {
      const ex = Math.cos(sa);
      const ey = Math.sin(sa);
      const sx = POOL.x + ex * (POOL.rx - 8);
      const sy = POOL.y + ey * (POOL.ry - 8);
      const L = 96 * over;
      ctx.strokeStyle = 'rgba(232, 244, 234, 0.75)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 9 * over;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + ex * L * 0.5, sy + ey * L * 0.5 + 4, sx + ex * L, sy + ey * L + 10);
      ctx.stroke();
      ctx.lineWidth = 4 * over;
      ctx.beginPath();
      ctx.moveTo(sx + ex * L, sy + ey * L + 10);
      ctx.quadraticCurveTo(sx + ex * (L + 22), sy + ey * (L + 22) + 16, sx + ex * (L + 34), sy + ey * (L + 34) + 26);
      ctx.stroke();
      ctx.fillStyle = '#eef5ec';
      for (let d = 0; d < 3; d++) {
        const dp = frac(t * 0.9 + d * 0.33);
        ctx.globalAlpha = clamp(over * (1 - dp) * 0.8, 0, 1);
        ctx.beginPath();
        ctx.arc(sx + ex * (L + 12 + dp * 30), sy + ey * (L + 12) + 14 + dp * 26, Math.max(0.6, 2.6 - dp), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
layout();
render(0);
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
