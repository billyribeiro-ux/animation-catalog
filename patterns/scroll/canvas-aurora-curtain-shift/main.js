/**
 * Aurora curtain on a 2D canvas. Scroll moves through three chapter keyframes — hue centre,
 * ripple amplitude, curtain height and wave speed all interpolate between them — while the
 * curtain itself keeps waving on a clock. Every column is a vertical gradient drawn with
 * additive compositing over a night sky, stars and two mountain ridges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CHAPTERS = [
  { hue: 142, spread: 16, amp: 46, lift: 0.4, speed: 0.55, freq: 5.2 },
  { hue: 186, spread: 26, amp: 92, lift: 0.32, speed: 0.95, freq: 7.6 },
  { hue: 284, spread: 32, amp: 64, lift: 0.44, speed: 0.7, freq: 6.4 },
];
const COLUMNS = 96; // columns in the main curtain
const STARS = 150;
const NAMES = ['Boreal', 'Tempest', 'Violet Hour'];
const LINES = [
  'Green curtains, low and steady, folding over the ridge.',
  'The band climbs and breaks — fast ripples, teal spray.',
  'Late and rare: violet bands, slow and high.',
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const numeralEl = document.querySelector('[data-numeral]');
const nameEl = document.querySelector('[data-name]');
const lineEl = document.querySelector('[data-line]');
const rail = [...document.querySelectorAll('.rail span')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stars = Array.from({ length: STARS }, () => ({ x: rand(), y: rand() * 0.68, r: 0.4 + rand() * 1.1, ph: rand() * 6.28 }));
const ridge = (base, rough) =>
  Array.from({ length: 49 }, (_, i) => {
    const x = i / 48;
    const y = base + Math.sin(x * 5.2 + rough * 7) * 0.035 + Math.sin(x * 11.7 + rough * 3) * 0.018 + (rand() - 0.5) * 0.012;
    return [x, Math.min(0.92, y)];
  });
const RIDGE_A = ridge(0.86, 1);
const RIDGE_B = ridge(0.93, 5);

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const mixKey = (a, b, t) => ({
  hue: lerp(a.hue, b.hue, t),
  spread: lerp(a.spread, b.spread, t),
  amp: lerp(a.amp, b.amp, t),
  lift: lerp(a.lift, b.lift, t),
  speed: lerp(a.speed, b.speed, t),
  freq: lerp(a.freq, b.freq, t),
});

function drawRidge(points, fill) {
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (const [x, y] of points) ctx.lineTo(x * W, y * H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawCurtainLayer(cols, phase, alphaScale, hueShift, k, t) {
  const ampPx = k.amp * (H / 720);
  const colW = W / cols + 1;
  for (let i = 0; i < cols; i++) {
    const x01 = i / (cols - 1);
    const w1 = Math.sin(x01 * k.freq + t * k.speed * 1.35 + phase);
    const w2 = Math.sin(x01 * k.freq * 2.3 - t * k.speed * 0.85 + 1.7 + phase);
    const yBottom = H * (k.lift + 0.04) + (w1 * 0.62 + w2 * 0.38) * ampPx;
    const colH = H * 0.46 * (0.55 + 0.45 * Math.sin(x01 * k.freq * 1.7 + t * k.speed * 0.6 + w1 + phase));
    if (colH < 8) continue;
    const hue = k.hue + Math.sin(x01 * 4.2 + t * 0.12 + phase) * k.spread + hueShift;
    const a = alphaScale;
    const grad = ctx.createLinearGradient(0, yBottom, 0, yBottom - colH);
    grad.addColorStop(0, `hsla(${hue}, 92%, 62%, ${a})`);
    grad.addColorStop(0.35, `hsla(${hue + 16}, 88%, 55%, ${a * 0.32})`);
    grad.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(i * (W / cols), yBottom - colH, colW, colH);
    ctx.fillStyle = `hsla(${hue}, 95%, 72%, ${a * 1.2})`;
    ctx.fillRect(i * (W / cols), yBottom - 2.5, colW, 2.5);
  }
}

let chapter = -1;
function setChapter(idx) {
  if (idx === chapter) return;
  chapter = idx;
  numeralEl.textContent = `CHAPTER ${['I', 'II', 'III'][idx]} / III`;
  nameEl.textContent = NAMES[idx];
  lineEl.textContent = LINES[idx];
  rail.forEach((el, i) => el.classList.toggle('on', i === idx));
}

const state = { p: 0 };
new ScrollTrigger({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    setChapter(Math.min(2, Math.floor(self.progress * 3)));
  },
});
setChapter(0);

function draw(p, t) {
  const pos = Math.min(1.9999, p * 2);
  const i = Math.floor(pos);
  const k = mixKey(CHAPTERS[i], CHAPTERS[Math.min(2, i + 1)], smooth(pos - i));

  // Night sky, tinted toward the chapter hue at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#030509');
  sky.addColorStop(0.55, `hsl(${k.hue}, 52%, 7%)`);
  sky.addColorStop(1, `hsl(${k.hue}, 46%, 11%)`);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Horizon glow.
  const glow = ctx.createRadialGradient(W * 0.5, H * 0.98, 0, W * 0.5, H * 0.98, H * 0.75);
  glow.addColorStop(0, `hsla(${k.hue}, 60%, 40%, 0.22)`);
  glow.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Stars.
  ctx.fillStyle = '#dfe9f5';
  for (const s of stars) {
    const a = 0.14 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.ph));
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Aurora: a dim back band, then the main curtain, additively.
  ctx.globalCompositeOperation = 'lighter';
  drawCurtainLayer(Math.round(COLUMNS / 2), 2.3, 0.22, -8, k, t);
  drawCurtainLayer(COLUMNS, 0, 0.44, 8, k, t);
  ctx.globalCompositeOperation = 'source-over';

  // Ridges sit in front of the curtain's lower edge.
  drawRidge(RIDGE_A, 'rgba(5, 9, 15, 0.94)');
  drawRidge(RIDGE_B, '#04060b');

  // Vignette.
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.46, H * 0.35, W * 0.5, H * 0.46, Math.max(W, H) * 0.82);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 4, 8, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

draw(0, 0);
let last = performance.now();
function frame(now) {
  const t = now * 0.001;
  draw(state.p, t);
  last = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
