/**
 * Total solar eclipse on one clock. The moon slides along a keyed path through the sun
 * disc; sky brightness follows coverage, Baily's beads flare into a diamond ring at each
 * contact, and the corona — a breathing field of streamer plumes — shows only while the
 * photosphere is hidden. Warm-started so the page opens mid-partial, just before the
 * diamond ring.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 14;          // seconds for the whole eclipse cycle
const WARMUP = 4.4;       // seconds into the cycle when the page opens
const SUN_R = 0.155;      // sun radius, share of the viewport min side
const MOON_FACTOR = 1.13; // moon radius = sun radius x this
const PLUME_COUNT = 72;   // corona streamers
const STAR_COUNT = 150;
const SLIDE = [           // [cycle fraction, moon offset in sun radii, + right]
  [0.0, 3.1], [0.40, 0.17], [0.475, 0.06], [0.5375, 0.0],
  [0.60, -0.06], [0.675, -0.17], [1.0, -3.1],
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 20240408;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const step01 = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},1)`;

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.4)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const GLOW_SUN = makeGlow('255,236,200');
const GLOW_BEAD = makeGlow('255,252,246');

const PLUMES = [];
for (let i = 0; i < PLUME_COUNT; i++) {
  const cluster = Math.max(0, Math.sin(i * 0.9) * 0.5 + Math.sin(i * 2.3 + 1.7) * 0.35);
  PLUMES.push({
    a: (i / PLUME_COUNT) * TAU + (rnd() - 0.5) * 0.12,
    len: 1.5 + 1.7 * rnd() * rnd() + cluster * 0.95,
    w: 0.05 + 0.09 * rnd(),
    ph: rnd() * TAU,
    sp: 0.35 + 0.5 * rnd(),
  });
}
const PROMS = [{ a: 0.5, s: 0.045 }, { a: 1.4, s: 0.03 }, { a: 2.6, s: 0.026 }, { a: 4.4, s: 0.05 }, { a: 5.6, s: 0.03 }];
const STAR_FIELD = [];
for (let i = 0; i < STAR_COUNT; i++) {
  STAR_FIELD.push({ x: rnd(), y: rnd() * 0.82, s: 0.8 + 1.5 * rnd(), ph: rnd() * TAU, sp: 0.6 + 1.8 * rnd(), b: 0.3 + 0.7 * rnd() });
}

let width = 1;
let height = 1;
let R = 10;
let moonR = 11;
const sun = { x: 0, y: 0 };
let skyNight = null;
let skyDay = null;
let groundPts = [];
const NIGHT_GROUND = [13, 20, 34];
const DAY_GROUND = [38, 54, 78];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const m = Math.min(width, height);
  R = m * SUN_R;
  moonR = R * MOON_FACTOR;
  sun.x = width * 0.6;
  sun.y = height * 0.42;
  skyNight = ctx.createLinearGradient(0, 0, 0, height);
  skyNight.addColorStop(0, '#04060e');
  skyNight.addColorStop(1, '#0a1424');
  skyDay = ctx.createLinearGradient(0, 0, 0, height);
  skyDay.addColorStop(0, '#8fb4dc');
  skyDay.addColorStop(0.72, '#dcebf5');
  skyDay.addColorStop(1, '#f1f5f8');
  groundPts = [];
  for (let x = 0; x <= width + 16; x += 16) {
    groundPts.push([x, height * 0.925 + Math.sin(x * 0.004 + 2) * height * 0.022 + Math.sin(x * 0.013) * height * 0.012]);
  }
}

function offsetAt(s) {
  for (let i = 0; i < SLIDE.length - 1; i++) {
    if (s <= SLIDE[i + 1][0]) {
      const local = step01((s - SLIDE[i][0]) / (SLIDE[i + 1][0] - SLIDE[i][0]));
      return SLIDE[i][1] + (SLIDE[i + 1][1] - SLIDE[i][1]) * local;
    }
  }
  return SLIDE[SLIDE.length - 1][1];
}

function coverage(d) {
  if (d <= moonR - R) return 1;
  if (d >= moonR + R) return 0;
  const dm = Math.max(d, 0.001);
  const a1 = moonR * moonR * Math.acos(Math.min(1, Math.max(-1, (dm * dm + moonR * moonR - R * R) / (2 * dm * moonR))));
  const a2 = R * R * Math.acos(Math.min(1, Math.max(-1, (dm * dm + R * R - moonR * moonR) / (2 * dm * R))));
  const z = 0.5 * Math.sqrt(Math.max(0, (-dm + moonR + R) * (dm + moonR - R) * (dm - moonR + R) * (dm + moonR + R)));
  return Math.min(1, (a1 + a2 - z) / (Math.PI * R * R));
}

function blit(spr, x, y, size, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - size / 2, y - size / 2, size, size);
}

function draw(nowMs) {
  const wall = nowMs / 1000;
  const s = ((wall + WARMUP) % LOOP) / LOOP;
  const u = offsetAt(s);
  const dx = u * R;
  const dy = -0.16 * R;
  const d = Math.hypot(dx, dy);
  const cov = coverage(d);
  const bright = step01((d / R - 0.16) / 0.6); // 1 = day, 0 = totality
  const coronaA = 1 - step01((d / R - 0.12) / 0.22);
  const dark = 1 - bright;

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyNight;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = bright;
  ctx.fillStyle = skyDay;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#ccd6ea';
  for (let i = 0; i < STAR_FIELD.length; i++) {
    const st = STAR_FIELD[i];
    const tw = Math.sin(wall * st.sp + st.ph);
    ctx.globalAlpha = dark * st.b * (0.35 + 0.65 * tw * tw);
    ctx.fillRect(st.x * width, st.y * height, st.s, st.s);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = css(mix(NIGHT_GROUND, DAY_GROUND, bright));
  ctx.beginPath();
  ctx.moveTo(-4, height + 4);
  for (let i = 0; i < groundPts.length; i++) ctx.lineTo(groundPts[i][0], groundPts[i][1]);
  ctx.lineTo(width + 4, height + 4);
  ctx.closePath();
  ctx.fill();

  blit(GLOW_SUN, sun.x, sun.y, R * 8, 0.14 + 0.3 * bright);

  if (coronaA > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    blit(GLOW_SUN, sun.x, sun.y, R * 5.4, coronaA * 0.5);
    ctx.fillStyle = '#f2ead6';
    const rot = wall * 0.02;
    for (let i = 0; i < PLUMES.length; i++) {
      const p = PLUMES[i];
      const L = R * p.len * (0.78 + 0.22 * Math.sin(wall * p.sp + p.ph));
      const a = p.a + rot;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bx = sun.x + ca * R * 1.04;
      const by = sun.y + sa * R * 1.04;
      const px = -sa * R * p.w;
      const py = ca * R * p.w;
      ctx.globalAlpha = coronaA * (0.05 + 0.07 * (0.5 + 0.5 * Math.sin(wall * p.sp * 1.7 + p.ph)));
      ctx.beginPath();
      ctx.moveTo(bx + px, by + py);
      ctx.lineTo(bx - px, by - py);
      ctx.lineTo(sun.x + ca * L, sun.y + sa * L);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = coronaA * 0.5;
    ctx.strokeStyle = 'rgba(250,242,224,0.85)';
    ctx.lineWidth = R * 0.09;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, R * 1.06, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 0.22 + 0.78 * bright;
  ctx.fillStyle = '#fff6df';
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, R * 0.97, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  const mx = sun.x + dx;
  const my = sun.y + dy;
  ctx.fillStyle = '#05060d';
  ctx.beginPath();
  ctx.arc(mx, my, moonR, 0, TAU);
  ctx.fill();
  if (coronaA > 0.02) {
    ctx.globalAlpha = coronaA * 0.08;
    ctx.strokeStyle = '#9db1d1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, moonR - 0.8, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ff6a52';
    for (let i = 0; i < PROMS.length; i++) {
      const p = PROMS[i];
      ctx.globalAlpha = coronaA * 0.8;
      ctx.beginPath();
      ctx.arc(sun.x + Math.cos(p.a) * R * 1.02, sun.y + Math.sin(p.a) * R * 1.02, R * p.s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const q = (Math.abs(u) - 0.14) / 0.12;
  const ring = Math.exp(-(q * q));
  if (ring > 0.02 && d > 1) {
    const ux = (sun.x - mx) / d;
    const uy = (sun.y - my) / d;
    const px = sun.x + ux * R * 0.985;
    const py = sun.y + uy * R * 0.985;
    const baseA = Math.atan2(uy, ux);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    blit(GLOW_BEAD, px, py, R * (1.1 + 0.6 * ring), ring * 0.95);
    ctx.globalAlpha = ring;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.6, 0, TAU);
    ctx.fill();
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const ba = baseA + k * 0.05;
      ctx.globalAlpha = ring * Math.exp(-(k * k) / 1.6) * 0.9;
      ctx.beginPath();
      ctx.arc(sun.x + Math.cos(ba) * R * 0.98, sun.y + Math.sin(ba) * R * 0.98, 1.3 + 0.9 * ring, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  phaseEl.textContent = cov >= 0.999 ? 'Totality' : cov > 0.9 ? "Baily's beads · diamond ring" : cov > 0.004 ? (u > 0 ? 'Partial · ingressing' : 'Partial · egressing') : 'Photosphere full';
  readoutEl.textContent = (cov * 100).toFixed(1) + '% obscured';
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
