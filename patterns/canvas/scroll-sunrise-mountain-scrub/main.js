/**
 * Scroll-scrubbed sunrise over layered mountains.
 *
 * One scrubbed ScrollTrigger maps the page scroll to 0..1 and every frame is a pure
 * function of that progress plus the wall clock: the sky gradient warms through night,
 * blue hour and dawn, stars fade, the sun climbs its arc, mist burns off the middle
 * ridge, the slopes catch colour and two flocks of birds cross once it is light.
 * Ambient bits (wing beats, star twinkle) run off the clock so the scene never freezes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = true; // scrub directly: the canvas is drawn from progress, no lag needed
const SUN_ARC = { x0: 0.16, x1: 0.74, y0: 0.86, y1: 0.26 }; // sun start/end, fractions
const MIST_BAND = { top: 0.6, bottom: 0.78 }; // where the valley mist sits
const BIRDS_FROM = 0.52; // progress at which the first flock crosses
const CLOCK_START = 5 * 60 + 38; // minutes, at progress 0
const CLOCK_SPAN = 104; // minutes gained by progress 1
// Sky keyframes: each stop is [progress, sky top, mid, horizon].
const SKY_KEYS = [
  [0.0, '#0b1026', '#251a3e', '#4a2b4e'],
  [0.35, '#20264e', '#5b3a63', '#c96f5a'],
  [0.65, '#5b79a6', '#e89a6b', '#ffd9a0'],
  [1.0, '#8fc4de', '#ffe3b8', '#fff3d8'],
];
// Ridges, back to front: base height, wave shape and [night, day] paper colours.
const RIDGES = [
  { base: 0.5, waves: [[6.2, 0.024, 1.3], [17, 0.012, 4.2]], colors: ['#1d2242', '#7f93b8'] },
  { base: 0.58, waves: [[7.4, 0.03, 3.4], [21, 0.014, 0.8]], colors: ['#171b36', '#5d739e'] },
  { base: 0.68, waves: [[8.6, 0.034, 5.2], [25, 0.016, 2.5]], colors: ['#111528', '#3c517e'] },
  { base: 0.79, waves: [[9.8, 0.03, 0.9], [29, 0.015, 5.6]], colors: ['#0b0e1e', '#26375e'] },
  { base: 0.92, waves: [[11, 0.018, 2.1], [33, 0.012, 4.0]], colors: ['#070a16', '#101d33'] },
];
const STARS = 110;
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const altEl = document.querySelector('[data-alt]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { p: 0 };
let width = 1;
let height = 1;
let stars = [];

// Deterministic little random generator so the star field is stable between layouts.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const random = mulberry32(11);
  stars = [];
  for (let index = 0; index < STARS; index++) {
    stars.push({ x: random(), y: random() * 0.55, r: 0.6 + random() * 1.3, tw: random() * 6.28 });
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)}, ${Math.round(ca[1] + (cb[1] - ca[1]) * t)}, ${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

// Piecewise-lerped sky colours at the current progress.
function skyColors(p) {
  let index = 0;
  while (index < SKY_KEYS.length - 2 && p > SKY_KEYS[index + 1][0]) index++;
  const [p0, ...c0] = SKY_KEYS[index];
  const [p1, ...c1] = SKY_KEYS[index + 1];
  const t = clamp01((p - p0) / (p1 - p0));
  return [mixHex(c0[0], c1[0], t), mixHex(c0[1], c1[1], t), mixHex(c0[2], c1[2], t)];
}

function drawRidge(ridge, p, light) {
  ctx.fillStyle = mixHex(ridge.colors[0], ridge.colors[1], light);
  ctx.beginPath();
  ctx.moveTo(-40, height + 40);
  const step = 10;
  for (let x = -40; x <= width + step; x += step) {
    const u = x / width;
    let y = ridge.base;
    for (const [freq, amp, phase] of ridge.waves) y += amp * Math.sin(u * freq + phase);
    ctx.lineTo(x, y * height);
  }
  ctx.lineTo(width + 40, height + 40);
  ctx.closePath();
  ctx.fill();
}

function drawBird(x, y, s, flap, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, s * 0.2);
  ctx.beginPath();
  ctx.moveTo(x - s, y - flap * s * 0.6);
  ctx.quadraticCurveTo(x - s * 0.3, y + s * 0.22, x, y);
  ctx.quadraticCurveTo(x + s * 0.3, y + s * 0.22, x + s, y - flap * s * 0.6);
  ctx.stroke();
}

function drawFlock(p, now, from, size, baseY, drift) {
  const span = 1 - from;
  const t = clamp01((p - from) / span);
  if (t <= 0 || t >= 1) return;
  const cx = width * (-0.18 + 1.36 * t) + drift;
  const cy = height * baseY + Math.sin(t * 5.2) * height * 0.03;
  const offs = [[0, 0], [30, 12], [58, 4], [88, 16], [116, 6]];
  for (let index = 0; index < offs.length; index++) {
    const flap = Math.sin(now * 0.009 + index * 1.9);
    drawBird(cx + offs[index][0] * size * 2.2, cy + offs[index][1] * size, size, flap, '#1c2333');
  }
}

function draw(p, now) {
  const light = smooth(0.16, 0.82, p); // how much daylight the slopes have caught
  const [top, mid, hor] = skyColors(p);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.92);
  sky.addColorStop(0, top);
  sky.addColorStop(0.55, mid);
  sky.addColorStop(1, hor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Stars, gone by mid-dawn.
  const starFade = 1 - smooth(0.06, 0.42, p);
  if (starFade > 0.01) {
    ctx.fillStyle = '#e8ecff';
    for (const star of stars) {
      ctx.globalAlpha = starFade * (0.35 + 0.65 * Math.abs(Math.sin(now * 0.0012 + star.tw)));
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun climbing its arc.
  const sunX = width * (SUN_ARC.x0 + (SUN_ARC.x1 - SUN_ARC.x0) * Math.pow(p, 0.92));
  const sunY = height * (SUN_ARC.y0 + (SUN_ARC.y1 - SUN_ARC.y0) * smooth(0.02, 1, p));
  const sunR = Math.max(14, width * 0.036);
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 6);
  halo.addColorStop(0, `rgba(255, 214, 150, ${0.32 + 0.3 * p})`);
  halo.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - sunR * 6, sunY - sunR * 6, sunR * 12, sunR * 12);
  ctx.fillStyle = mixHex('#ff6a3a', '#ffe9a8', p);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Ridges with mist burning off between the second and third.
  for (let index = 0; index < RIDGES.length; index++) {
    drawRidge(RIDGES[index], p, light);
    if (index === 1) {
      const mist = 0.5 * (1 - smooth(0.22, 0.85, p));
      if (mist > 0.01) {
        const fog = ctx.createLinearGradient(0, height * MIST_BAND.top, 0, height * MIST_BAND.bottom);
        fog.addColorStop(0, 'rgba(255, 216, 196, 0)');
        fog.addColorStop(0.45, `rgba(255, 216, 196, ${mist})`);
        fog.addColorStop(1, 'rgba(255, 216, 196, 0)');
        ctx.fillStyle = fog;
        ctx.fillRect(0, height * MIST_BAND.top, width, height * (MIST_BAND.bottom - MIST_BAND.top));
      }
    }
  }

  // Bird flocks once the light arrives.
  drawFlock(p, now, BIRDS_FROM, 7, 0.26, 0);
  drawFlock(p, now, BIRDS_FROM + 0.14, 4.4, 0.2, width * 0.16);
}

function updateReadout(p) {
  const minutes = CLOCK_START + p * CLOCK_SPAN;
  const hh = Math.floor(minutes / 60);
  const mm = Math.floor(minutes % 60);
  clockEl.textContent = `${hh}:${String(mm).padStart(2, '0')}`;
  altEl.textContent = `${p >= 0.04 ? '+' : ''}${Math.round(-4 + p * 42)}°`;
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  gsap.set(fillEl, { scaleX: p });
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    state.p = self.progress;
    updateReadout(self.progress);
  },
});
updateReadout(state.p);

function frame(now) {
  draw(state.p, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
