/**
 * Dusk auto-timeshift. A canvas landscape drifts through dawn, day, dusk and night on its
 * own clock: the sky gradient, the sun and moon arcs, the stars, the ridge silhouettes and
 * the cabin's lamp glow are all read off one cycle position, and a readout ticks through
 * the 24-hour day with them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DAY_LENGTH = 12; // seconds for one full dawn → day → dusk → night cycle
const START_T = 0.02; // cycle position when the page opens, just after dawn breaks
const STARS = 150;
const CABIN_X = 0.74; // horizontal home of the cabin on the near ridge
const TAU = Math.PI * 2;
// Palette stops: sky bands, orb colour and the three ridge silhouettes at each phase.
const STOPS = [
  { at: 0.0, top: '#453f72', mid: '#d08a9c', low: '#ffc79e', orb: '#ffd9a0', far: '#7a6d94', midc: '#51446e', near: '#2e2748' },
  { at: 0.25, top: '#6fa9e0', mid: '#a9cef2', low: '#eef5fc', orb: '#fff3cf', far: '#9cb6a6', midc: '#6f9279', near: '#42644d' },
  { at: 0.5, top: '#343061', mid: '#c65f5e', low: '#ff9e63', orb: '#ffcf8e', far: '#5d4d78', midc: '#3e3459', near: '#272142' },
  { at: 0.75, top: '#060a1a', mid: '#0e1730', low: '#1d2748', orb: '#dfe9ff', far: '#182440', midc: '#111b31', near: '#0a1222' },
  { at: 1.0, top: '#453f72', mid: '#d08a9c', low: '#ffc79e', orb: '#ffd9a0', far: '#7a6d94', midc: '#51446e', near: '#2e2748' },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const css = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

const scene = (t) => {
  let i = 0;
  while (STOPS[i + 1].at < t) i++;
  const a = STOPS[i];
  const b = STOPS[i + 1];
  let f = (t - a.at) / (b.at - a.at);
  f = f * f * (3 - 2 * f);
  const out = {};
  for (const key of ['top', 'mid', 'low', 'orb', 'far', 'midc', 'near']) {
    out[key] = mix(hex(a[key]), hex(b[key]), f);
  }
  return out;
};

const nightness = (t) => {
  const d = Math.min(Math.abs(t - 0.75), 1 - Math.abs(t - 0.75));
  return Math.max(0, 1 - d / 0.22);
};

const glowSprite = (rgb) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.85)`);
  grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
};
const sunGlow = glowSprite([255, 214, 150]);
const moonGlow = glowSprite([195, 214, 255]);
const lampGlow = glowSprite([255, 194, 100]);

const makeRidge = (base, amp, f1, f2, seed) => {
  const pts = [];
  for (let i = 0; i <= 90; i++) {
    const x = i / 90;
    const y = base - amp * (0.6 * Math.sin(x * f1 * TAU + seed) + 0.4 * Math.sin(x * f2 * TAU + seed * 1.7));
    pts.push([x, y]);
  }
  return pts;
};
const nearYAt = (x) => 0.86 - 0.06 * (0.6 * Math.sin(x * 0.7 * TAU + 4.4) + 0.4 * Math.sin(x * 1.9 * TAU + 7.48));

let W = 1;
let H = 1;
let ridges = [];
let stars = [];

const layout = () => {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ridges = [
    makeRidge(0.64, 0.055, 1.3, 3.1, 0.7),
    makeRidge(0.74, 0.07, 0.9, 2.3, 2.1),
    makeRidge(0.86, 0.06, 0.7, 1.9, 4.4),
  ];
  let seed = 9;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  stars = Array.from({ length: STARS }, () => ({
    x: rand(),
    y: rand() * 0.62,
    r: rand() < 0.12 ? 2.2 : 1.3,
    base: 0.35 + rand() * 0.65,
    spd: 0.6 + rand() * 1.6,
    ph: rand() * TAU,
  }));
};

const drawRidge = (pts, color) => {
  ctx.beginPath();
  ctx.moveTo(-2, H + 2);
  pts.forEach(([x, y]) => ctx.lineTo(x * W, y * H));
  ctx.lineTo(W + 2, H + 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

const drawOrb = (sprite, u, disc) => {
  const x = W * (0.08 + 0.84 * u);
  const y = H * 0.88 - Math.sin(u * Math.PI) * H * 0.64;
  const r = H * 0.32;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, H * 0.042, 0, TAU);
  ctx.fillStyle = disc;
  ctx.fill();
};

const drawCabin = (c, night) => {
  const x = CABIN_X * W;
  const y = nearYAt(CABIN_X) * H;
  const s = Math.max(34, W * 0.052);
  const body = c.near.map((v) => Math.round(v * 0.62));
  ctx.fillStyle = css(body);
  ctx.fillRect(x - s / 2, y - s * 0.42, s, s * 0.42);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.6, y - s * 0.4);
  ctx.lineTo(x, y - s * 0.78);
  ctx.lineTo(x + s * 0.6, y - s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + s * 0.24, y - s * 0.9, s * 0.09, s * 0.26);
  if (night > 0.02) {
    const r = s * 0.95;
    ctx.globalAlpha = 0.55 * night;
    ctx.drawImage(lampGlow, x - r, y - s * 0.32 - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = `rgba(255, 199, 90, ${(0.25 + 0.75 * night).toFixed(3)})`;
  ctx.fillRect(x - s * 0.26, y - s * 0.3, s * 0.16, s * 0.14);
  ctx.fillRect(x + s * 0.08, y - s * 0.3, s * 0.16, s * 0.14);
};

const render = (now) => {
  const t = (START_T + now / DAY_LENGTH) % 1;
  const c = scene(t);
  const night = nightness(t);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, css(c.top));
  sky.addColorStop(0.55, css(c.mid));
  sky.addColorStop(1, css(c.low));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  if (night > 0.02) {
    ctx.fillStyle = '#eaf0ff';
    stars.forEach((s) => {
      const tw = 0.5 + 0.5 * Math.sin(now * s.spd + s.ph);
      ctx.globalAlpha = night * s.base * tw;
      ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
    });
    ctx.globalAlpha = 1;
  }
  if (t <= 0.5) drawOrb(sunGlow, t * 2, css(c.orb));
  else drawOrb(moonGlow, (t - 0.5) * 2, '#e6eeff');
  drawRidge(ridges[0], css(c.far));
  drawRidge(ridges[1], css(c.midc));
  drawRidge(ridges[2], css(c.near));
  drawCabin(c, night);
  const hours = (6 + t * 24) % 24;
  const label = `${String(Math.floor(hours)).padStart(2, '0')}:${String(Math.floor((hours % 1) * 60)).padStart(2, '0')}`;
  if (clockEl.textContent !== label) clockEl.textContent = label;
  const phase = t < 0.07 ? 'dawn' : t < 0.25 ? 'morning' : t < 0.45 ? 'afternoon' : t < 0.56 ? 'dusk' : t < 0.7 ? 'evening' : t < 0.93 ? 'night' : 'first light';
  if (phaseEl.textContent !== phase) phaseEl.textContent = phase;
};

layout();
render(performance.now() / 1000);
new ResizeObserver(layout).observe(hero);

const frame = (now) => {
  render(now / 1000);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
