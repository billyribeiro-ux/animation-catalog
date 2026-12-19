/**
 * Mudskipper on the exposed tidal flats. Every frame is a pure function of the
 * clock, so the captured stills always land on the same three beats: the planted
 * fin-prop, the big mid-hop, and the splat into the burrow pool.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOPS = [
  { from: 0.505, to: 0.6, t0: 1.85, t1: 2.45, arc: 0.1 }, // x fractions, seconds, arc (of height)
  { from: 0.6, to: 0.83, t0: 2.55, t1: 3.6, arc: 0.235 },
];
const GULP = { t0: 3.7, t1: 4.38 }; // air gulp at the tide edge
const TURN = { t0: 4.38, t1: 4.58 }; // turn back toward the burrow
const DIVE = { t0: 4.56, t1: 4.82 }; // the dive into the pool
const ENTRY = 4.8; // the fish crosses the surface
const CROWN = { t0: 4.66, t1: 5.36, peak: 4.92 }; // splash crown
const RING0 = 4.74; // first splash ring
const RING_GAP = 0.24;
const RING_LIFE = 0.95;
const PEEK = 5.32; // eyes rise above the pool
const HORIZON = 0.36; // sky line, fraction of height
const WALK = 0.735; // the line the fish travels on
const BURROW = { x: 0.7, y: 0.845 }; // burrow pool centre
const TIDE_X = 0.865; // where the tide sheet begins
const FISH_LEN = 300; // px at a 720-tall frame
const LEG_H = 76; // stilt height under the chest
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1;
let skyGrad, mudGrad, poolGrad, glowGrad;
let streaks = [], speckles = [], drops = [], spikes = [], plops = [];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = clamp(H / 720, 0.7, 1.3);

  skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON * H);
  skyGrad.addColorStop(0, '#94a29c');
  skyGrad.addColorStop(0.62, '#c3bd9f');
  skyGrad.addColorStop(1, '#e9c795');
  mudGrad = ctx.createLinearGradient(0, HORIZON * H, 0, H);
  mudGrad.addColorStop(0, '#8e7c5b');
  mudGrad.addColorStop(0.34, '#74653f');
  mudGrad.addColorStop(1, '#493b25');
  poolGrad = ctx.createLinearGradient(0, WALK * H - 70 * S, 0, H);
  poolGrad.addColorStop(0, '#b7cabf');
  poolGrad.addColorStop(1, '#4f6a66');
  glowGrad = ctx.createRadialGradient(0.62 * W, HORIZON * H, 0, 0.62 * W, HORIZON * H, 0.6 * W);
  glowGrad.addColorStop(0, 'rgba(244,204,140,0.34)');
  glowGrad.addColorStop(1, 'rgba(244,204,140,0)');

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  streaks = [];
  for (let i = 0; i < 16; i++) streaks.push({ x: (0.44 + rnd() * 0.56) * W, y: (HORIZON + 0.06 + rnd() * 0.58) * H, w: (60 + rnd() * 220) * S, a: 0.04 + rnd() * 0.1, dark: rnd() > 0.55 });
  speckles = [];
  for (let i = 0; i < 36; i++) speckles.push({ x: (0.44 + rnd() * 0.56) * W, y: (HORIZON + 0.05 + rnd() * 0.6) * H, r: (0.8 + rnd() * 2.2) * S, a: 0.05 + rnd() * 0.12 });
  drops = [];
  for (let i = 0; i < 13; i++) drops.push({ a: -Math.PI * (0.12 + rnd() * 0.76), v: (150 + rnd() * 240) * S, r: (2.2 + rnd() * 2.4) * S });
  spikes = [];
  for (let i = 0; i < 10; i++) spikes.push({ a: -Math.PI + (i / 9) * Math.PI * 0.9, len: (20 + rnd() * 34) * S, w: (4 + rnd() * 5) * S });
  plops = [];
  for (const h of HOPS) for (let i = 0; i < 6; i++) plops.push({ t: h.t1 + 0.03, x: h.to * W + (rnd() - 0.5) * 130 * S, vx: (rnd() - 0.5) * 170 * S, vy: -(90 + rnd() * 150) * S, r: (1.6 + rnd() * 2.2) * S });
}

function fishPose(t) {
  const legH = LEG_H * S;
  let x = HOPS[0].from * W, y = WALK * H - legH + Math.sin(t * 2.1) * 2 * S;
  let ang = -0.1 + Math.sin(t * 2.1) * 0.02, fin = 0, mouth = 0, throat = 0, curl = 0, face = 1, air = 0, sc = 1;
  for (const h of HOPS) {
    const u = clamp((t - h.t0) / (h.t1 - h.t0), 0, 1);
    x = t < h.t0 ? h.from * W : t > h.t1 ? h.to * W : (h.from + (h.to - h.from) * u) * W;
    if (t >= h.t0 && t <= h.t1) {
      const lift = Math.sin(Math.PI * u);
      y = WALK * H - legH - h.arc * H * lift;
      ang = -0.26 + 0.46 * u;
      fin = lift; curl = lift * 0.35; air = lift;
    }
  }
  if (t >= GULP.t0) {
    const p = smooth(GULP.t0, GULP.t1, t) * (1 - smooth(GULP.t1, GULP.t1 + 0.14, t));
    mouth = p; throat = p; ang -= 0.22 * p;
  }
  if (t > TURN.t0) face = Math.cos(Math.PI * clamp((t - TURN.t0) / (TURN.t1 - TURN.t0), 0, 1));
  if (t > DIVE.t0) {
    const q = clamp((t - DIVE.t0) / (DIVE.t1 - DIVE.t0), 0, 1);
    x = lerp(HOPS[1].to, BURROW.x + 0.014, q) * W;
    y = lerp(WALK * H - legH, BURROW.y * H + 8 * S, q) - 0.04 * H * Math.sin(Math.PI * q);
    ang = 0.1 + q * 0.85;
    fin = 0.4 * (1 - q);
    sc = 1 - 0.45 * q;
  }
  let squash = 1;
  for (const h of HOPS) squash -= 0.1 * Math.exp(-(((t - h.t1) / 0.055) ** 2));
  return { x, y, ang, fin, mouth, throat, curl, face, air, sc, squash };
}

function stilt(sx, sy, ex, ey, fx, fy, tone, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(52,42,24,0.5)';
  ctx.lineWidth = 13.5 * S;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.strokeStyle = tone;
  ctx.lineWidth = 9.5 * S;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40,32,16,0.4)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const u0 = 0.3 + i * 0.18;
    ctx.beginPath();
    ctx.moveTo(lerp(ex, fx, u0), lerp(ey, fy, u0) - 4 * S);
    ctx.lineTo(lerp(ex, fx, u0 + 0.14), lerp(ey, fy, u0 + 0.14) + 3 * S);
    ctx.stroke();
  }
  if (alpha > 0.6) {
    ctx.beginPath();
    ctx.ellipse(fx, fy + 2 * S, 9 * S, 4 * S, 0, 0, Math.PI * 2);
    ctx.fillStyle = tone;
    ctx.fill();
  }
  ctx.restore();
}

function eye(ex, ey, r, far) {
  ctx.beginPath();
  ctx.arc(ex, ey, r, 0, Math.PI * 2);
  ctx.fillStyle = far ? '#6e5f40' : '#7d6c4e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex, ey - r * 0.05, r * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = '#e9e2cd';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + r * 0.3, ey - r * 0.08, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#221b10';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + r * 0.42, ey - r * 0.24, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,252,240,0.85)';
  ctx.fill();
}

function bodyPath(L, BH) {
  ctx.beginPath();
  ctx.moveTo(L * 0.5, -BH * 0.06);
  ctx.bezierCurveTo(L * 0.44, -BH * 0.85, L * 0.06, -BH, -L * 0.2, -BH * 0.7);
  ctx.bezierCurveTo(-L * 0.38, -BH * 0.48, -L * 0.52, -BH * 0.12, -L * 0.5, BH * 0.04);
  ctx.bezierCurveTo(-L * 0.48, BH * 0.28, -L * 0.28, BH * 0.66, -L * 0.02, BH * 0.72);
  ctx.bezierCurveTo(L * 0.26, BH * 0.8, L * 0.45, BH * 0.42, L * 0.5, -BH * 0.06);
  ctx.closePath();
}

function drawFish(f) {
  const L = FISH_LEN * S, BH = 48 * S;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.face * f.sc, f.sc * f.squash);
  ctx.rotate(f.ang);
  const tuck = f.fin;
  stilt(L * 0.06, BH * 0.3, lerp(L * 0.02, L * 0.06, tuck), lerp(LEG_H * S * 0.6, BH * 0.55, tuck), lerp(-L * 0.06, 0, tuck), lerp(LEG_H * S + 2 * S, BH * 0.66, tuck), '#6e5f40', lerp(1, 0.15, tuck));
  ctx.save();
  ctx.translate(-L * 0.47, -BH * 0.05);
  ctx.rotate(f.curl * 0.7);
  ctx.beginPath();
  ctx.moveTo(2 * S, -BH * 0.26);
  ctx.quadraticCurveTo(-L * 0.12, -BH * 0.46, -L * 0.19, -BH * 0.07);
  ctx.quadraticCurveTo(-L * 0.24, BH * 0.02, -L * 0.19, BH * 0.15);
  ctx.quadraticCurveTo(-L * 0.12, BH * 0.36, 2 * S, BH * 0.28);
  ctx.closePath();
  ctx.fillStyle = '#6a5c38';
  ctx.fill();
  ctx.restore();
  bodyPath(L, BH);
  ctx.fillStyle = '#7d6c4e';
  ctx.fill();
  ctx.save();
  bodyPath(L, BH);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(-L * 0.04, BH * 0.42, L * 0.36, BH * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(178,160,120,0.75)';
  ctx.fill();
  for (const b of [[-0.3, 0.05, 0.13, 0.3], [-0.08, -0.18, 0.11, 0.26], [0.14, 0.02, 0.12, 0.28], [0.32, 0.18, 0.08, 0.2]]) {
    ctx.beginPath();
    ctx.ellipse(b[0] * L, b[1] * BH, b[2] * L, b[3] * BH, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74,64,42,0.55)';
    ctx.fill();
  }
  ctx.restore();
  bodyPath(L, BH);
  ctx.strokeStyle = 'rgba(52,42,24,0.5)';
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -BH * 0.74);
  ctx.quadraticCurveTo(-L * 0.02, -BH * 1.14, L * 0.14, -BH * 0.8);
  ctx.closePath();
  ctx.fillStyle = 'rgba(125,108,78,0.9)';
  ctx.fill();
  stilt(L * 0.16, BH * 0.35, lerp(L * 0.28, L * 0.1, tuck), lerp(LEG_H * S * 0.55, BH * 0.5, tuck), lerp(L * 0.22, L * 0.02, tuck), lerp(LEG_H * S, BH * 0.62, tuck), '#8d7c58', lerp(1, 0.15, tuck));
  eye(L * 0.16, -BH * 0.66, 11.5 * S, true);
  eye(L * 0.28, -BH * 0.52, 14 * S, false);
  if (f.throat > 0.02) {
    ctx.beginPath();
    ctx.ellipse(L * 0.3, BH * 0.52, (22 + 12 * f.throat) * S, (12 + 8 * f.throat) * S, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168,152,116,0.85)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(L * 0.495, BH * 0.02);
  ctx.quadraticCurveTo(L * 0.4, BH * (0.16 + f.mouth * 0.24), L * 0.28, BH * (0.16 + f.mouth * 0.08));
  ctx.strokeStyle = 'rgba(40,30,14,0.8)';
  ctx.lineWidth = 2.4 * S;
  ctx.stroke();
  if (f.mouth > 0.2) {
    ctx.beginPath();
    ctx.moveTo(L * 0.5, BH * 0);
    ctx.quadraticCurveTo(L * 0.44, BH * (0.1 + f.mouth * 0.2), L * 0.36, BH * (0.12 + f.mouth * 0.14));
    ctx.quadraticCurveTo(L * 0.44, BH * 0.06, L * 0.5, BH * 0.06);
    ctx.closePath();
    ctx.fillStyle = 'rgba(30,22,10,0.8)';
    ctx.fill();
  }
  ctx.restore();
}

function drawBurrow() {
  const hx = BURROW.x * W, hy = BURROW.y * H;
  ctx.beginPath();
  ctx.ellipse(hx, hy + 7 * S, 158 * S, 30 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(168,146,100,0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx, hy, 98 * S, 26 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#221a0e';
  ctx.fill();
}

function drawHoleWater() {
  const hx = BURROW.x * W, hy = BURROW.y * H;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 1.5 * S, 88 * S, 20 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#48626b';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx - 22 * S, hy - 4 * S, 38 * S, 7 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(216,234,228,0.35)';
  ctx.fill();
}

function drawPool() {
  const x0 = TIDE_X * W;
  ctx.beginPath();
  ctx.moveTo(x0, WALK * H - 44 * S);
  ctx.quadraticCurveTo(W * 0.945, WALK * H - 62 * S, W + 2, WALK * H - 30 * S);
  ctx.lineTo(W + 2, H);
  ctx.lineTo(x0 + 70 * S, H);
  ctx.quadraticCurveTo(x0 - 10 * S, WALK * H + 90 * S, x0, WALK * H - 44 * S);
  ctx.closePath();
  ctx.fillStyle = poolGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0, WALK * H - 44 * S);
  ctx.quadraticCurveTo(W * 0.945, WALK * H - 62 * S, W + 2, WALK * H - 30 * S);
  ctx.strokeStyle = 'rgba(244,230,192,0.5)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(230,226,196,0.18)';
  ctx.fillRect(W * 0.9, WALK * H - 10 * S, W * 0.09, 3 * S);
  ctx.fillRect(W * 0.92, WALK * H + 40 * S, W * 0.07, 3 * S);
}

function tailTip(t) {
  const dt = t - ENTRY;
  if (dt > 0.26 || dt < 0) return;
  const k = 1 - dt / 0.26;
  const hx = BURROW.x * W, hy = BURROW.y * H;
  ctx.save();
  ctx.translate(hx + 16 * S, hy - 2 * S);
  ctx.rotate(-0.7 + dt * 7);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(24 * S * k, -9 * S * k, 42 * S * k, -S);
  ctx.quadraticCurveTo(22 * S * k, 8 * S * k, 0, 2 * S);
  ctx.closePath();
  ctx.fillStyle = '#77683f';
  ctx.fill();
  ctx.restore();
}

function drawSplash(t) {
  const hx = BURROW.x * W, hy = BURROW.y * H;
  const cw = smooth(CROWN.t0, CROWN.peak, t) * (1 - smooth(CROWN.peak, CROWN.t1, t));
  if (cw > 0.01) {
    ctx.fillStyle = 'rgba(226,239,232,0.85)';
    for (const sp of spikes) {
      const len = cw * sp.len * 1.6;
      const bx = hx + Math.cos(sp.a) * 24 * S, by = hy + Math.sin(sp.a) * 8 * S;
      const tx = hx + Math.cos(sp.a) * (24 + len) * S, ty = hy + Math.sin(sp.a) * (8 + len * 0.6) * S;
      ctx.beginPath();
      ctx.moveTo(bx - sp.w, by);
      ctx.quadraticCurveTo((bx + tx) / 2, (by + ty) / 2 - len * 0.18, tx, ty);
      ctx.quadraticCurveTo((bx + tx) / 2, (by + ty) / 2 + len * 0.12, bx + sp.w, by);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(hx, hy - 2 * S, (70 + 30 * cw) * S, (16 + 7 * cw) * S, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(214,233,226,${(0.5 * cw).toFixed(3)})`;
    ctx.fill();
  }
  const dt = t - (CROWN.peak - 0.18);
  if (dt > 0) {
    ctx.fillStyle = 'rgba(226,239,232,0.9)';
    for (const d of drops) {
      const x = hx + Math.cos(d.a) * d.v * dt;
      const y = hy + Math.sin(d.a) * d.v * dt + 520 * S * dt * dt;
      if (y > hy + 6 * S || x < hx - 320 * S || x > hx + 320 * S) continue;
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 3; i++) {
    const rs = t - (RING0 + i * RING_GAP);
    if (rs <= 0 || rs >= RING_LIFE) continue;
    const p = rs / RING_LIFE;
    ctx.beginPath();
    ctx.ellipse(hx, hy, (26 + 215 * p) * S, (7 + 50 * p) * S, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(216,234,228,${(0.55 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, (3.2 - 2.2 * p) * S);
    ctx.stroke();
  }
  if (t > PEEK) {
    const rise = smooth(PEEK, PEEK + 0.55, t);
    const blink = t % 3.6 > 3.42 ? 0.18 : 1;
    for (const dx of [-13, 13]) {
      ctx.beginPath();
      ctx.ellipse(hx + dx * S, hy - 4 * S * rise, 7 * S, Math.max(1, (5.5 * rise + 1.2) * blink) * S, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#7d6c4e';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx + (dx + 2.4) * S, hy - 4 * S * rise, 3.4 * S * Math.max(0.3, blink), 0, Math.PI * 2);
      ctx.fillStyle = '#221b10';
      ctx.fill();
    }
  }
}

function drawPlops(t) {
  ctx.fillStyle = 'rgba(62,50,28,0.8)';
  for (const p of plops) {
    const dt = t - p.t;
    if (dt <= 0 || dt > 0.5) continue;
    const x = p.x + p.vx * dt;
    const y = WALK * H + p.vy * dt + 640 * S * dt * dt;
    if (y > WALK * H + 6 * S) continue;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render(t) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, HORIZON * H + 1);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, HORIZON * H + 1);
  ctx.fillStyle = 'rgba(122,138,128,0.5)';
  ctx.fillRect(0, HORIZON * H, W, 8 * S);
  ctx.fillStyle = 'rgba(246,228,188,0.55)';
  ctx.fillRect(0.44 * W, HORIZON * H, W * 0.56, 1.6);
  ctx.fillStyle = mudGrad;
  ctx.fillRect(0, HORIZON * H, W, H - HORIZON * H);
  for (const st of streaks) {
    ctx.fillStyle = st.dark ? `rgba(56,46,26,${st.a})` : `rgba(228,206,152,${st.a})`;
    ctx.fillRect(st.x, st.y, st.w, 2.4 * S);
  }
  for (const sp of speckles) {
    ctx.fillStyle = `rgba(44,35,18,${sp.a})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBurrow();
  drawPool();
  const f = fishPose(t);
  if (t <= ENTRY) {
    ctx.beginPath();
    ctx.ellipse(f.x, WALK * H + 7 * S, FISH_LEN * S * 0.42 * (1 - f.air * 0.35), 7.5 * S, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(32,24,10,${(0.26 - f.air * 0.15).toFixed(3)})`;
    ctx.fill();
    drawFish(f);
  } else {
    tailTip(t);
  }
  drawHoleWater();
  drawSplash(t);
  drawPlops(t);
}

function stageText(t) {
  if (t < HOPS[0].t0) return 'planted on its fins';
  if (t < HOPS[1].t0) return 'first spring';
  if (t < GULP.t0) return 'airborne mid-hop';
  if (t < TURN.t0) return 'at the tide edge';
  if (t < PEEK) return 'into the burrow';
  return 'home in the burrow';
}

let t0 = null, ready = false;
document.fonts.ready.then(() => { ready = true; });

function frame(now) {
  if (ready && t0 === null) t0 = now;
  const t = t0 === null ? 0 : (now - t0) / 1000;
  render(t);
  const st = stageText(t);
  if (st !== readout.textContent) readout.textContent = st;
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
