/**
 * Raku crackle. A plate pulled red-hot from the kiln cools on the bench: its glaze
 * crazes into hairline cells that spider outward from the centre, then the heat drains
 * and the fired lacquer takes an ash-grey crackle with a few ember veins. Pure canvas;
 * every frame is a pure function of the clock, so the cycle loops and seeks cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.6; // seconds for glow, craze, cool, hold and reheat
const GLOW_HOLD = 2.4; // seconds the plate glows intact before crazing
const CRAZE_END = 5.2; // crazing spreads until this second
const COOL_END = 6.8; // heat drains until this second
const HOLD_END = 8.6; // the cooled plate holds until here, then reheats
const CELL_MIN = 0.105; // minimum crack-site distance, as a share of the radius
const CELL_LINK = 0.155; // sites closer than this share a crack line
const EMBER_COUNT = 34; // drifting embers over the bench
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const tempEl = document.querySelector('[data-temp]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const pad3 = (v) => String(Math.max(0, Math.round(v))).padStart(3, '0');

let W = 1;
let H = 1;

// Seeded, deterministic crackle network in plate-local unit coordinates.
let seed = 20260402;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sites = [];
let guard = 0;
while (sites.length < 130 && guard < 5000) {
  guard++;
  const a = rnd() * Math.PI * 2;
  const r = Math.sqrt(rnd()) * 0.92;
  const u = Math.cos(a) * r;
  const v = Math.sin(a) * r;
  if (sites.every((s) => Math.hypot(s[0] - u, s[1] - v) >= CELL_MIN)) sites.push([u, v]);
}
const edges = [];
for (let i = 0; i < sites.length; i++) {
  for (let j = i + 1; j < sites.length; j++) {
    const d = Math.hypot(sites[i][0] - sites[j][0], sites[i][1] - sites[j][1]);
    if (d < CELL_LINK) {
      const mr = Math.hypot((sites[i][0] + sites[j][0]) / 2, (sites[i][1] + sites[j][1]) / 2);
      const ta = GLOW_HOLD + (CRAZE_END - GLOW_HOLD) * Math.min(0.97, Math.max(0, Math.pow(mr, 1.15) + (rnd() - 0.5) * 0.16)) + rnd() * 0.1;
      edges.push({ a: sites[i], b: sites[j], ta, vein: edges.length % 7 === 0, i: edges.length });
    }
  }
}

const embers = [];
for (let i = 0; i < EMBER_COUNT; i++) {
  embers.push({
    x0: 0.4 + rnd() * 0.58,
    y0: rnd(),
    sp: 0.01 + rnd() * 0.02,
    w: 0.5 + rnd(),
    ph: rnd() * Math.PI * 2,
    tint: 130 + Math.floor(rnd() * 70),
  });
}

// The photograph fired into the lacquer: a muted ember-palette landscape, precomputed
// once so the render stays a pure function of the clock.
const HZ = -0.06; // horizon line, as a share of the radius relative to the plate centre
const SUN = [0.24, -0.34]; // sun position in plate-local units
const RIDGE_FAR = [];
const RIDGE_NEAR = [];
for (let i = 0; i <= 28; i++) {
  const x = -1.06 + (i / 28) * 2.12;
  RIDGE_FAR.push([x, HZ - 0.17 - 0.11 * (Math.sin(x * 2.3 + 1.2) * 0.5 + 0.5) - 0.05 * Math.sin(x * 5.3 + 3.1)]);
  RIDGE_NEAR.push([x, HZ + 0.33 - 0.1 * (Math.sin(x * 1.9 + 4.1) * 0.5 + 0.5) - 0.04 * Math.sin(x * 4.4 + 0.6)]);
}
const BIRDS = [
  [-0.36, -0.5, 0.03],
  [-0.24, -0.6, 0.024],
  [-0.46, -0.64, 0.02],
];

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const HOT = [
  [0, hex('#fff4d6')],
  [0.32, hex('#ffbd62')],
  [0.62, hex('#f4651f')],
  [0.85, hex('#c23a0c')],
  [1, hex('#7c2106')],
];
const COLD = [
  [0, hex('#4a3a2c')],
  [0.32, hex('#332921')],
  [0.62, hex('#262019')],
  [0.85, hex('#1e1913')],
  [1, hex('#191410')],
];
const mix = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function heatAt(t) {
  if (t < GLOW_HOLD) return 1 + 0.05 * Math.sin(t * 3.1);
  if (t < CRAZE_END) return lerp(1, 0.55, (t - GLOW_HOLD) / (CRAZE_END - GLOW_HOLD));
  if (t < COOL_END) return lerp(0.55, 0.07, (t - CRAZE_END) / (COOL_END - CRAZE_END));
  if (t < HOLD_END) return 0.07;
  return lerp(0.07, 1, (t - HOLD_END) / (LOOP - HOLD_END));
}

function updateChip(t, heat) {
  let phase;
  if (t < GLOW_HOLD) phase = 'INCANDESCENT — OUT OF THE KILN';
  else if (t < CRAZE_END) phase = `CRAZING ${pad3(((t - GLOW_HOLD) / (CRAZE_END - GLOW_HOLD)) * 100)}%`;
  else if (t < COOL_END) phase = 'HEAT DRAINING';
  else phase = 'COOLED — CRACKLE SET';
  phaseEl.textContent = phase;
  tempEl.textContent = `${pad3(56 + 884 * clamp01(heat))}°C`;
}

// The picture under the fired lacquer, drawn in the ember palette on charcoal: a low
// sun over ridged water, a lone figure on the near shore. Alpha is the lacquer's clear
// depth, so the picture surfaces only as the heat drains.
function drawPhoto(cx, cy, R, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = alpha;

  // sky warming toward the horizon
  const sky = ctx.createLinearGradient(0, cy - R, 0, cy + HZ * R);
  sky.addColorStop(0, '#1d1510');
  sky.addColorStop(0.45, '#41291a');
  sky.addColorStop(0.8, '#794b24');
  sky.addColorStop(1, '#b37b41');
  ctx.fillStyle = sky;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

  // low sun with a soft bloom
  const sx = cx + SUN[0] * R;
  const sy = cy + SUN[1] * R;
  const bloom = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.4);
  bloom.addColorStop(0, 'rgba(255, 190, 110, 0.5)');
  bloom.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.fillStyle = 'rgba(243, 216, 162, 0.85)';
  ctx.beginPath();
  ctx.arc(sx, sy, R * 0.075, 0, Math.PI * 2);
  ctx.fill();

  // far ridge line
  ctx.fillStyle = '#5d402a';
  ctx.beginPath();
  ctx.moveTo(cx - 1.06 * R, cy + R);
  for (const p of RIDGE_FAR) ctx.lineTo(cx + p[0] * R, cy + p[1] * R);
  ctx.lineTo(cx + 1.06 * R, cy + R);
  ctx.closePath();
  ctx.fill();

  // water from the horizon down
  const wy = cy + HZ * R;
  const water = ctx.createLinearGradient(0, wy, 0, cy + R);
  water.addColorStop(0, '#31221a');
  water.addColorStop(1, '#140e09');
  ctx.fillStyle = water;
  ctx.fillRect(cx - R, wy, R * 2, cy + R - wy);

  // the sun's reflection, a broken warm streak
  const refl = ctx.createLinearGradient(0, wy, 0, wy + R * 0.55);
  refl.addColorStop(0, 'rgba(240, 176, 94, 0.4)');
  refl.addColorStop(1, 'rgba(240, 176, 94, 0)');
  ctx.fillStyle = refl;
  ctx.fillRect(sx - R * 0.09, wy, R * 0.18, R * 0.55);
  ctx.fillStyle = 'rgba(244, 190, 110, 0.3)';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(sx - R * (0.05 + i * 0.02), wy + R * (0.16 + i * 0.13), R * (0.1 + i * 0.04), R * 0.012);
  }

  // near shore bank with a lone figure
  ctx.fillStyle = '#221710';
  ctx.beginPath();
  ctx.moveTo(cx - 1.06 * R, cy + R);
  for (const p of RIDGE_NEAR) ctx.lineTo(cx + p[0] * R, cy + p[1] * R);
  ctx.lineTo(cx + 1.06 * R, cy + R);
  ctx.closePath();
  ctx.fill();
  const fx = cx - 0.3 * R;
  const fy = cy + (HZ + 0.36) * R;
  ctx.fillStyle = '#120b07';
  ctx.beginPath();
  ctx.arc(fx, fy - R * 0.085, R * 0.014, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(fx - R * 0.009, fy - R * 0.07, R * 0.018, R * 0.07);

  // a few birds high in the sky
  ctx.strokeStyle = 'rgba(18, 11, 7, 0.8)';
  ctx.lineWidth = Math.max(1, R * 0.008);
  for (const b of BIRDS) {
    const px = cx + b[0] * R;
    const py = cy + b[1] * R;
    const bs = b[2];
    ctx.beginPath();
    ctx.moveTo(px - bs * R, py + bs * R * 0.35);
    ctx.quadraticCurveTo(px, py - bs * R * 0.3, px + bs * R, py + bs * R * 0.35);
    ctx.stroke();
  }

  // lacquer mute and vignette keep the picture low-contrast and under the glaze
  ctx.fillStyle = 'rgba(16, 11, 8, 0.18)';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const vig = ctx.createRadialGradient(cx, cy, R * 0.45, cx, cy, R);
  vig.addColorStop(0, 'rgba(12, 8, 5, 0)');
  vig.addColorStop(1, 'rgba(12, 8, 5, 0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const heat = heatAt(t);
  const cool = 1 - clamp01((heat - 0.07) / 0.93);
  ctx.clearRect(0, 0, W, H);

  const cx = W * 0.641;
  const cy = H * 0.55;
  const R = Math.min(W, H) * 0.34;

  // warm pool of kiln light on the bench
  const pool = ctx.createRadialGradient(cx, H * 0.96, 0, cx, H * 0.96, W * 0.42);
  pool.addColorStop(0, `rgba(255, 96, 24, ${0.15 * heat})`);
  pool.addColorStop(1, 'rgba(255, 96, 24, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  // incandescent halo around the body
  const pulse = 1 + 0.03 * Math.sin(t * 3.1);
  const halo = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.32 * pulse);
  halo.addColorStop(0, `rgba(255, 128, 34, ${0.30 * heat})`);
  halo.addColorStop(1, 'rgba(255, 128, 34, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // the plate: hot ramp cooling into charcoal
  const pg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.08, cx, cy, R);
  for (let k = 0; k < HOT.length; k++) pg.addColorStop(HOT[k][0], mix(HOT[k][1], COLD[k][1], cool));
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = pg;
  ctx.fill();

  // the photograph fired into the lacquer shows through as the plate cools
  drawPhoto(cx, cy, R, clamp01((cool - 0.16) / 0.5));

  // craze: glow pass then carbon/ash core pass, spidering outward over time
  ctx.lineCap = 'round';
  for (const e of edges) {
    if (t <= e.ta) continue;
    const p = Math.min(1, (t - e.ta) / 0.5);
    const x2 = cx + lerp(e.a[0], e.b[0], p) * R;
    const y2 = cy + lerp(e.a[1], e.b[1], p) * R;
    const x1 = cx + e.a[0] * R;
    const y1 = cy + e.a[1] * R;
    const glow = 0.34 * heat + (e.vein ? (0.1 + 0.1 * Math.sin(t * 2.2 + e.i)) * cool : 0);
    if (glow > 0.02) {
      ctx.strokeStyle = `rgba(255, 138, 40, ${glow})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = mix(hex('#1c0a03'), hex('#9a8771'), cool);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // rim and, once cold, a slate rim light
  ctx.strokeStyle = '#140d07';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  if (cool > 0.05) {
    ctx.strokeStyle = `rgba(188, 198, 208, ${0.12 * cool})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, -2.4, -0.6);
    ctx.stroke();
  }

  // embers drifting off the cooling body
  for (const e of embers) {
    const yy = (((e.y0 - t * e.sp) % 1) + 1) % 1;
    const px = e.x0 * W + Math.sin(t * e.w + e.ph) * 26;
    const py = yy * (H + 60) - 30;
    const alpha = (0.16 + 0.5 * heat) * (0.4 + 0.6 * Math.sin(yy * Math.PI));
    ctx.fillStyle = `rgba(255, ${e.tint}, 44, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + (e.ph % 1.6), 0, Math.PI * 2);
    ctx.fill();
  }

  updateChip(t, heat);
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
