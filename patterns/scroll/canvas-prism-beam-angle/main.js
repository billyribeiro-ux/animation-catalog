/**
 * Prism beam angle: a white beam enters a glass triangle and leaves as a fan of
 * spectral rays. Scroll swings the exit fan's central angle across the room and
 * opens the dispersion angle, so the rainbow projected on the far wall slides and
 * spreads with the page. Everything is a pure function of scroll progress - no clock,
 * so the scene settles the moment the scroll does.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RAYS = 22; // spectral rays in the exit fan
const SWEEP = 0.95; // radians the fan centre sweeps across the full scroll
const SPREAD_MAX = 0.4; // radians of dispersion when fully scrolled
const SCRUB = 0.8; // seconds the light lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleOut = document.querySelector('[data-angle]');
const spreadOut = document.querySelector('[data-spread]');
const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

let w = 1;
let h = 1;

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.height = Math.round(h * Math.min(window.devicePixelRatio || 1, 1.5));
  ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
}

function render() {
  const p = Math.min(1, Math.max(0, state.p));
  const s = Math.min(w, h);
  const prismX = w * 0.54;
  const prismY = h * 0.48;
  const size = s * 0.36;
  // Equilateral-ish glass triangle
  const top = [prismX, prismY - size * 0.66];
  const left = [prismX - size * 0.6, prismY + size * 0.44];
  const right = [prismX + size * 0.6, prismY + size * 0.44];

  // Entry point on the left face; the lamp lifts as the page scrolls.
  const entryT = 0.52;
  const entry = [left[0] + (top[0] - left[0]) * entryT, left[1] + (top[1] - left[1]) * entryT];
  const lampY = prismY + size * (0.62 - 0.3 * p);
  const lamp = [w * 0.07, lampY];
  // Exit point slides down the right face with scroll.
  const exitT = 0.38 + 0.22 * p;
  const exit = [right[0] + (top[0] - right[0]) * exitT, right[1] + (top[1] - right[1]) * exitT];

  const theta = -0.38 + p * SWEEP; // fan centre: up-right at the top of the page, down-right at the end
  const spread = 0.07 + SPREAD_MAX * p;

  ctx.clearRect(0, 0, w, h);

  // Wall on the right: the projected band lands here.
  const wallX = w * 0.962;
  const wallDist = wallX - exit[0];
  const wallY = exit[1] + Math.tan(theta) * wallDist;
  const bandH = 54 + spread * 620;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Projected spectrum on the wall: soft glow, then the band itself.
  const glow = ctx.createLinearGradient(wallX - 30, 0, wallX + 34, 0);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0)');
  glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.10)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(wallX - 30, wallY - bandH / 2 - 24, 64, bandH + 48);
  const band = ctx.createLinearGradient(0, wallY - bandH / 2, 0, wallY + bandH / 2);
  const stops = 9;
  for (let i = 0; i <= stops; i++) {
    const hue = 0.72 - (0.72 * i) / stops;
    band.addColorStop(i / stops, `hsla(${hue * 360}, 92%, 60%, 0.6)`);
  }
  ctx.fillStyle = band;
  ctx.fillRect(wallX, wallY - bandH / 2, 12, bandH);

  // Exit fan: violet bends hardest, red least.
  const len = Math.hypot(w, h) * 0.9;
  for (let i = 0; i < RAYS; i++) {
    const f = RAYS === 1 ? 0.5 : i / (RAYS - 1);
    const dir = theta + spread / 2 - (spread * f);
    const hue = 0.72 - 0.72 * f;
    const dx = Math.cos(dir);
    const dy = Math.sin(dir);
    const px = -dy;
    const py = dx;
    const w0 = 3.5;
    const w1 = 22;
    const ex = exit[0] + dx * len;
    const ey = exit[1] + dy * len;
    const grad = ctx.createLinearGradient(exit[0], exit[1], ex, ey);
    grad.addColorStop(0, `hsla(${hue * 360}, 95%, 66%, 0.30)`);
    grad.addColorStop(0.55, `hsla(${hue * 360}, 95%, 62%, 0.10)`);
    grad.addColorStop(1, `hsla(${hue * 360}, 95%, 60%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(exit[0] + (px * w0) / 2, exit[1] + (py * w0) / 2);
    ctx.lineTo(ex + (px * w1) / 2, ey + (py * w1) / 2);
    ctx.lineTo(ex - (px * w1) / 2, ey - (py * w1) / 2);
    ctx.lineTo(exit[0] - (px * w0) / 2, exit[1] - (py * w0) / 2);
    ctx.closePath();
    ctx.fill();
  }

  // White core and incoming beam.
  const core = ctx.createLinearGradient(exit[0], exit[1], exit[0] + Math.cos(theta) * len, exit[1] + Math.sin(theta) * len);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  core.addColorStop(0.4, 'rgba(255, 255, 255, 0.12)');
  core.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.strokeStyle = core;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(exit[0], exit[1]);
  ctx.lineTo(exit[0] + Math.cos(theta) * len, exit[1] + Math.sin(theta) * len);
  ctx.stroke();

  const inGrad = ctx.createLinearGradient(lamp[0], lamp[1], entry[0], entry[1]);
  inGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  inGrad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
  ctx.strokeStyle = inGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lamp[0], lamp[1]);
  ctx.lineTo(entry[0], entry[1]);
  ctx.stroke();

  // Internal refracted beam, slightly bent.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(entry[0], entry[1]);
  ctx.lineTo(exit[0], exit[1]);
  ctx.stroke();

  // Lamp: hot core with halo.
  const halo = ctx.createRadialGradient(lamp[0], lamp[1], 1, lamp[0], lamp[1], 70);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  halo.addColorStop(0.25, 'rgba(255, 244, 214, 0.35)');
  halo.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lamp[0], lamp[1], 70, 0, TAU);
  ctx.fill();

  // Glass: faint tint, crisp edges, glints at the vertices.
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(right[0], right[1]);
  ctx.lineTo(left[0], left[1]);
  ctx.closePath();
  ctx.fillStyle = 'rgba(170, 200, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 232, 255, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (const v of [top, left, right]) {
    ctx.fillStyle = 'rgba(240, 248, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(v[0], v[1], 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  angleOut.textContent = `${(theta * DEG).toFixed(1)}\u00B0`;
  spreadOut.textContent = `${(spread * DEG).toFixed(1)}\u00B0`;
}

// --- Scroll wiring ----------------------------------------------------------------------------
const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function loop() {
  render();
  requestAnimationFrame(loop);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(loop);
