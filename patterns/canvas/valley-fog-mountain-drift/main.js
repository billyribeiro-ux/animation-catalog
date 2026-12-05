/**
 * Layered dawn valley. Five ridge silhouettes are baked as point rows at layout; their
 * colours are interpolated between a night and a dawn palette by a cosine light curve so
 * far ridges catch the light first. Fog bands live in the gaps between ridges as drifting,
 * breathing soft blobs that thin out as the light rises. One clock drives everything.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 26;          // seconds for a full night-dawn-night light cycle
const WARMUP = 6;         // seconds into the cycle when the page opens
const LAYERS = 5;
const FOG_PER_BAND = 6;   // blobs in each valley gap
const DRIFT = 1;          // fog drift speed multiplier
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 4477;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeBlob(rgb) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 64, 0, 128, 64, 120);
  grad.addColorStop(0, `rgba(${rgb},0.85)`);
  grad.addColorStop(0.5, `rgba(${rgb},0.38)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const v = g.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 128);
  return c;
}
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
const FOG_COOL = makeBlob('223,232,240');
const FOG_WARM = makeBlob('244,222,198');
const GLOW_SUN = makeGlow('255,214,160');

const PHASES = [[1.7, 4.1, 0.6], [2.9, 1.3, 2.2], [0.4, 3.7, 4.4], [5.1, 2.6, 1.1], [3.3, 5.8, 2.9]];
const NIGHT_L = [[58, 74, 107], [45, 58, 88], [34, 48, 74], [24, 36, 58], [16, 24, 40]];
const DAWN_L = [[217, 167, 152], [183, 138, 134], [143, 106, 114], [93, 74, 88], [57, 48, 74]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},1)`;

const FOGS = [];
for (let b = 0; b < LAYERS - 1; b++) {
  for (let i = 0; i < FOG_PER_BAND; i++) {
    FOGS.push({ band: b, u: rnd(), yo: rnd() - 0.5, w: 0.55 + 0.65 * rnd(), h: 0.6 + 0.6 * rnd(), sp: 0.035 + 0.05 * rnd(), ph: rnd() * TAU });
  }
}

let width = 1;
let height = 1;
let RIDGES = [];
let BASY = [];
let skyNight = null;
let skyDawn = null;
const SUN = { x: 0, y: 0 };
let sunR = 10;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  RIDGES = [];
  BASY = [];
  for (let z = 0; z < LAYERS; z++) {
    const baseline = height * (0.4 + 0.125 * z);
    BASY.push(baseline);
    const ampA = height * 0.08 * (1 - z * 0.1);
    const ampB = height * 0.028 * (1 + z * 0.18);
    const ampC = height * 0.011 * (1 + z * 0.35);
    const pts = [];
    for (let x = 0; x <= width + 12; x += 12) {
      pts.push([
        x,
        baseline - (Math.sin(x * 0.0032 + PHASES[z][0]) * ampA + Math.sin(x * 0.0087 + PHASES[z][1]) * ampB + Math.sin(x * 0.021 + PHASES[z][2]) * ampC),
      ]);
    }
    RIDGES.push(pts);
  }
  skyNight = ctx.createLinearGradient(0, 0, 0, height);
  skyNight.addColorStop(0, '#161e33');
  skyNight.addColorStop(0.6, '#2c2a44');
  skyNight.addColorStop(1, '#463c52');
  skyDawn = ctx.createLinearGradient(0, 0, 0, height);
  skyDawn.addColorStop(0, '#7fa2c6');
  skyDawn.addColorStop(0.62, '#e5b494');
  skyDawn.addColorStop(1, '#f6ddba');
  SUN.x = width * 0.66;
  SUN.y = height * 0.4;
  sunR = Math.min(width, height);
}

function draw(nowMs) {
  const wall = nowMs / 1000;
  const s = ((wall + WARMUP) % LOOP) / LOOP;
  const L = 0.5 - 0.5 * Math.cos(s * TAU);

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyNight;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = L;
  ctx.fillStyle = skyDawn;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = (0.05 + 0.55 * L) * (0.7 + 0.3 * Math.sin(wall * 0.9));
  ctx.drawImage(GLOW_SUN, SUN.x - sunR * 0.75, SUN.y - sunR * 0.75, sunR * 1.5, sunR * 1.5);

  for (let z = 0; z < LAYERS; z++) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = css(mix(NIGHT_L[z], DAWN_L[z], Math.min(1, L * (1.08 - z * 0.16))));
    ctx.beginPath();
    ctx.moveTo(-4, height + 4);
    const pts = RIDGES[z];
    for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.lineTo(width + 4, height + 4);
    ctx.closePath();
    ctx.fill();

    if (z < LAYERS - 1) {
      const thick = (0.5 + 0.22 * Math.sin(wall * 0.16 + z * 1.9)) * (1 - 0.35 * L);
      for (let i = 0; i < FOGS.length; i++) {
        const blob = FOGS[i];
        if (blob.band !== z) continue;
        const a = thick * (0.55 + 0.45 * Math.sin(wall * 1.1 + blob.ph));
        if (a < 0.01) continue;
        const x = (((blob.u + wall * blob.sp * DRIFT) % 1.4) - 0.2) * width;
        const bw = blob.w * width * 0.55;
        const bh = blob.h * height * 0.24;
        const y = BASY[z] + blob.yo * height * 0.1;
        ctx.globalAlpha = a * (1 - L * 0.7);
        ctx.drawImage(FOG_COOL, x - bw / 2, y - bh / 2, bw, bh);
        ctx.globalAlpha = a * L * 0.85;
        ctx.drawImage(FOG_WARM, x - bw / 2, y - bh / 2, bw, bh);
      }
    }
  }
  ctx.globalAlpha = 1;

  const thick0 = (0.5 + 0.22 * Math.sin(wall * 0.16)) * (1 - 0.35 * L);
  phaseEl.textContent = L > 0.55 ? 'thin to patches' : L > 0.2 ? 'rolling, thinning' : 'rolling thick';
  const mins = 280 + Math.round(L * 90);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  readoutEl.textContent = `${Math.round(thick0 * 150)}% · ${hh}:${mm}`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
