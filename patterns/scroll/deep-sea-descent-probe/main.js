/**
 * Pinned deep-sea descent on a 2D canvas. Scroll is the winch: a probe sinks through a
 * water column whose light fades with depth, past five creature silhouettes anchored to
 * fixed depths. Marine snow streams upward, god rays die out in the first third, a headlamp
 * cone lights the water ahead, and a canvas depth tape plus DOM telemetry count fathoms.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FATHOMS = 3800; // depth at the bottom of the scroll
const SNOW = 170; // marine-snow particles
const PARALLAX = 2.6; // how many viewport-heights creatures pass per unit progress
const TAPES = 1000; // fathoms visible on the depth tape
const ZONES = [
  [0.2, 'SUNLIGHT'],
  [0.45, 'TWILIGHT'],
  [0.75, 'MIDNIGHT'],
  [1.01, 'ABYSSAL'],
];
const CREATURES = [
  { p: 0.15, x: 0.72, s: 1.0, kind: 'jelly' },
  { p: 0.33, x: 0.2, s: 0.8, kind: 'school' },
  { p: 0.52, x: 0.68, s: 1.15, kind: 'squid' },
  { p: 0.7, x: 0.28, s: 0.95, kind: 'angler' },
  { p: 0.88, x: 0.6, s: 1.6, kind: 'whale' },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const tempEl = document.querySelector('[data-temp]');
const psiEl = document.querySelector('[data-psi]');
const zoneEl = document.querySelector('[data-zone]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const snow = Array.from({ length: SNOW }, () => ({
  x: rand(),
  y0: rand(),
  size: 0.7 + rand() * 1.7,
  drift: 6 + rand() * 16,
  a: 0.12 + rand() * 0.26,
}));

const WATER = [
  [0.0, '#0d566c', '#093a4d'],
  [0.22, '#073a52', '#052838'],
  [0.45, '#04283c', '#021b2a'],
  [0.68, '#021724', '#01101c'],
  [1.0, '#010a12', '#00060c'],
];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const waterAt = (p) => {
  let i = 0;
  while (i < WATER.length - 2 && p > WATER[i + 1][0]) i++;
  const [p0, a0, b0] = WATER[i];
  const [p1, a1, b1] = WATER[i + 1];
  const t = Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
  const ca = hex(a0).map((v, k) => Math.round(v + (hex(a1)[k] - v) * t));
  const cb = hex(b0).map((v, k) => Math.round(v + (hex(b1)[k] - v) * t));
  return [`rgb(${ca.join(',')})`, `rgb(${cb.join(',')})`];
};

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// --- Creature silhouettes ---------------------------------------------------------------------
function jelly(x, y, s, t) {
  const r = 46 * s;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI, 0);
  ctx.quadraticCurveTo(x + r, y + r * 0.5, x, y + r * 0.42);
  ctx.quadraticCurveTo(x - r, y + r * 0.5, x - r, y);
  ctx.fill();
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const bx = x - r * 0.7 + (k * r * 1.4) / 4;
    const sway = Math.sin(t * 1.8 + k) * 10 * s;
    ctx.moveTo(bx, y + r * 0.4);
    ctx.quadraticCurveTo(bx + sway, y + r * 1.4, bx - sway, y + r * 2.3);
  }
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.stroke();
}
function school(x, y, s, t) {
  for (let k = 0; k < 8; k++) {
    const fx = x + ((k % 4) - 1.5) * 44 * s + Math.sin(t * 1.2 + k) * 6;
    const fy = y + (Math.floor(k / 4) - 0.5) * 34 * s + Math.cos(t * 1.6 + k * 2) * 5;
    const len = 22 * s;
    ctx.beginPath();
    ctx.ellipse(fx, fy, len, len * 0.34, -0.12, 0, Math.PI * 2);
    ctx.moveTo(fx - len, fy);
    ctx.lineTo(fx - len * 1.5, fy - len * 0.3);
    ctx.lineTo(fx - len * 1.5, fy + len * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}
function squid(x, y, s, t) {
  const r = 40 * s;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.7);
  ctx.quadraticCurveTo(x + r * 0.8, y - r * 0.4, x + r * 0.34, y + r * 0.2);
  ctx.lineTo(x - r * 0.34, y + r * 0.2);
  ctx.quadraticCurveTo(x - r * 0.8, y - r * 0.4, x, y - r * 1.7);
  ctx.fill();
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const bx = x - r * 0.3 + (k * r * 0.6) / 5;
    const sway = Math.sin(t * 1.5 + k * 1.4) * 14 * s;
    ctx.moveTo(bx, y + r * 0.2);
    ctx.quadraticCurveTo(bx + sway, y + r * 1.3, bx - sway, y + r * 2.4);
  }
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = ctx.fillStyle;
  ctx.stroke();
}
function angler(x, y, s, t) {
  const r = 44 * s;
  ctx.beginPath();
  ctx.arc(x, y, r, 0.5, Math.PI * 1.6);
  ctx.quadraticCurveTo(x + r * 0.2, y + r * 0.5, x - r * 0.6, y + r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.55, y - r * 0.5);
  ctx.quadraticCurveTo(x + r * 1.1, y - r * 1.3, x + r * 0.75, y - r * 1.45);
  ctx.stroke();
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = ctx.fillStyle;
  const lx = x + r * 0.75;
  const ly = y - r * 1.5;
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 16 * s);
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.95)');
  glow.addColorStop(0.4, 'rgba(255, 190, 90, 0.35)');
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 16 * s, 0, Math.PI * 2);
  ctx.fill();
}
function whale(x, y, s, t) {
  const L = 190 * s;
  ctx.beginPath();
  ctx.moveTo(x - L, y);
  ctx.quadraticCurveTo(x - L * 0.4, y - L * 0.34, x + L * 0.32, y - L * 0.18);
  ctx.quadraticCurveTo(x + L * 0.62, y - L * 0.1, x + L * 0.78, y - L * 0.02);
  ctx.quadraticCurveTo(x + L * 0.4, y + L * 0.16, x, y + L * 0.14);
  ctx.quadraticCurveTo(x - L * 0.5, y + L * 0.2, x - L, y);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - L * 0.88, y - L * 0.02);
  ctx.quadraticCurveTo(x - L * 1.22, y - L * 0.3, x - L * 1.3, y - L * 0.05);
  ctx.quadraticCurveTo(x - L * 1.18, y + L * 0.08, x - L * 0.88, y + L * 0.08);
  ctx.fill();
}

const DRAW = { jelly, school, squid, angler, whale };

// ---------------------------------------------------------------------------------------------
const state = { p: 0 };
let zone = 'SUNLIGHT';

function telemetry(p) {
  const depth = Math.round(p * MAX_FATHOMS);
  depthEl.textContent = `${depth.toLocaleString('en-US')} FTH`;
  tempEl.textContent = `${(13.8 - 12.1 * Math.pow(p, 0.65)).toFixed(1)} °C`;
  psiEl.textContent = `${Math.round(depth * 2.67).toLocaleString('en-US')} PSI`;
  const z = ZONES.find(([limit]) => p < limit)[1];
  if (z !== zone) {
    zone = z;
    zoneEl.textContent = z;
  }
}

function drawProbe(x, y, t) {
  // Headlamp cone, drawn under the hull.
  const flicker = 0.14 + 0.05 * (0.5 + 0.5 * Math.sin(t * 17));
  const cone = ctx.createLinearGradient(x, y, x + 150, y + 230);
  cone.addColorStop(0, `rgba(190, 240, 255, ${flicker})`);
  cone.addColorStop(1, 'rgba(190, 240, 255, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x + 46, y + 10);
  ctx.lineTo(x + 170, y + 250);
  ctx.lineTo(x + 30, y + 250);
  ctx.closePath();
  ctx.fill();

  // Rising bubbles.
  ctx.fillStyle = 'rgba(200, 235, 245, 0.3)';
  for (let i = 0; i < 6; i++) {
    const life = ((t * 34 + i * 41) % 110) / 110;
    ctx.globalAlpha = 0.34 * (1 - life);
    ctx.beginPath();
    ctx.arc(x - 62 + Math.sin(t * 2 + i * 2.4) * 6, y - 6 - life * 84, 1.6 + i * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Hull.
  ctx.beginPath();
  ctx.roundRect(x - 58, y - 23, 116, 46, 22);
  ctx.fillStyle = '#12303e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 220, 240, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#12303e';
  ctx.fillRect(x - 12, y - 34, 24, 12); // top fin
  const port = ctx.createRadialGradient(x + 30, y - 2, 0, x + 30, y - 2, 12);
  port.addColorStop(0, 'rgba(200, 245, 255, 0.95)');
  port.addColorStop(1, 'rgba(90, 170, 200, 0.35)');
  ctx.fillStyle = port;
  ctx.beginPath();
  ctx.arc(x + 30, y - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d2230';
  ctx.fillRect(x - 70, y - 3, 14, 6); // propeller shaft
  const spin = Math.sin(t * 26);
  ctx.fillStyle = 'rgba(160, 220, 240, 0.4)';
  ctx.beginPath();
  ctx.ellipse(x - 74, y, 3, 10 * Math.abs(spin) + 2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTape(depth) {
  const x0 = W - 56;
  const pxPerFth = H / TAPES;
  ctx.strokeStyle = 'rgba(160, 220, 240, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, 12);
  ctx.lineTo(x0, H - 12);
  ctx.stroke();
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  const first = Math.ceil((depth - TAPES / 2) / 25) * 25;
  for (let d = Math.max(0, first); d <= depth + TAPES / 2; d += 25) {
    const y = H * 0.5 + (d - depth) * pxPerFth;
    if (y < 14 || y > H - 14) continue;
    const major = d % 100 === 0;
    ctx.strokeStyle = major ? 'rgba(160, 220, 240, 0.45)' : 'rgba(160, 220, 240, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + (major ? 14 : 7), y);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = 'rgba(140, 180, 195, 0.55)';
      ctx.fillText(String(d), x0 + 18, y + 3);
    }
  }
  ctx.fillStyle = '#ffc780';
  ctx.fillRect(x0 - 22, H * 0.5 - 1, 22, 2);
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(String(depth), x0 - 6, H * 0.5 - 8);
}

function draw(p, t) {
  const [top, bottom] = waterAt(p);
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, top);
  water.addColorStop(1, bottom);
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  // God rays, gone by 38% of the descent.
  if (p < 0.38) {
    const a = 1 - p / 0.38;
    for (let i = 0; i < 6; i++) {
      const x = W * (0.12 + i * 0.15);
      const sway = Math.sin(t * 0.25 + i * 1.7) * 30;
      const ray = ctx.createLinearGradient(x, 0, x + 70, H * 0.75);
      ray.addColorStop(0, `rgba(190, 245, 255, ${0.12 * a})`);
      ray.addColorStop(1, 'rgba(190, 245, 255, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(x + sway, -8);
      ctx.lineTo(x + 90 + sway, -8);
      ctx.lineTo(x + 190 + sway, H * 0.78);
      ctx.lineTo(x + 60 + sway, H * 0.78);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Marine snow streaming upward as the probe sinks.
  ctx.fillStyle = 'rgb(190, 222, 232)';
  for (const s of snow) {
    const y = (((s.y0 * H - p * H * 4.5 - (t * s.drift) / s.size) % H) + H) % H;
    ctx.globalAlpha = s.a;
    ctx.fillRect(s.x * W + Math.sin(t * 0.8 + s.y0 * 20) * 8, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Creatures anchored to depths.
  const fill = `rgba(${Math.round(lerp(4, 34, p))}, ${Math.round(lerp(22, 64, p))}, ${Math.round(lerp(32, 86, p))}, ${0.62 + p * 0.2})`;
  for (const c of CREATURES) {
    const y = H * 0.5 + (c.p - p) * H * PARALLAX;
    if (y < -H * 0.35 || y > H * 1.35) continue;
    ctx.fillStyle = fill;
    DRAW[c.kind](W * c.x + Math.sin(t * 0.5 + c.p * 9) * 14, y, c.s, t);
  }

  drawProbe(W * 0.44 + Math.sin(t * 0.6) * 8, H * 0.42, t);
  drawTape(Math.round(p * MAX_FATHOMS));

  const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, H * 0.3, W * 0.5, H * 0.45, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, `rgba(0, 3, 6, ${0.4 + p * 0.35})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

const lerp = (a, b, t) => a + (b - a) * t;

new ScrollTrigger({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    telemetry(self.progress);
  },
});
telemetry(0);
draw(0, 0);

function frame(now) {
  draw(state.p, now * 0.001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
