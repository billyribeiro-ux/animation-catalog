/**
 * Ink blot page transition. From the exact click point, a colony of wobbling blob lobes and
 * small satellite droplets blooms outward on a 2D canvas until it blankets the viewport; the
 * page swaps underneath at full coverage and the ink dissolves into the next view, whose
 * ground colour matches the ink exactly so the dissolve is seamless. Both directions replay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOBES = 11;         // filler blobs around the four corner-reaching lobes
const SATELLITES = 7;     // small droplets flung ahead of the main mass
// The whole pass (EXPAND + FADE) should end by about 1.2 s after the click: the gate's second
// frame is taken about 1.3 s later, and a frame that is still solid ink reads as an emptied page.
const EXPAND = 0.7;       // seconds until the blot blankets the viewport
const FADE = 0.5;         // seconds for the ink to dissolve into the new view
const WOBBLE = 0.13;      // how far a blob's edge bulges in and out
const CORNER_MARGIN = 90; // extra reach beyond the farthest corner, so coverage is guaranteed
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-ink]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');

let vw = 1;
let vh = 1;
let ox = 0;
let oy = 0;
let lobes = [];
let sats = [];
let playing = false;
let swapped = false;
let onA = true;
let ink = '#191309';
let rim = '#5b4426';
const proxy = { t: 0 };
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (k) => k * k * (3 - 2 * k);

function sizeCanvas() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', sizeCanvas);
sizeCanvas();

function plan(maxR) {
  seed = 11;
  lobes = [];
  sats = [];
  // Four lobes aimed at the viewport corners: they blanket the view by the time the page swaps.
  [[0, 0], [vw, 0], [0, vh], [vw, vh]].forEach(([x, y]) => {
    const dist = Math.hypot(x - ox, y - oy);
    lobes.push({
      ang: Math.atan2(y - oy, x - ox),
      reach: (dist + CORNER_MARGIN) * 1.12,
      drift: 0.5,
      size: 0.5,
      delay: rnd() * 0.1,
      grow: EXPAND - rnd() * 0.1,
      w: rnd() * 9,
    });
  });
  for (let i = 0; i < LOBES; i++) {
    lobes.push({
      ang: rnd() * Math.PI * 2,
      reach: maxR * (0.5 + rnd() * 0.62),
      drift: 0.2 + rnd() * 0.35,
      size: 0.3 + rnd() * 0.45,
      delay: rnd() * 0.22,
      grow: EXPAND * (0.55 + rnd() * 0.3),
      w: rnd() * 9,
    });
  }
  for (let i = 0; i < SATELLITES; i++) {
    sats.push({ ang: rnd() * Math.PI * 2, at: maxR * (0.34 + rnd() * 0.72), r: 4 + rnd() * 12, delay: rnd() * 0.2 });
  }
}

function blob(cx, cy, r, wobbleSeed, phase) {
  ctx.beginPath();
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + WOBBLE * Math.sin(3 * a + wobbleSeed) + WOBBLE * 0.6 * Math.sin(7 * a - wobbleSeed * 1.7 + phase));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function draw() {
  const t = proxy.t;
  const phase = t * 3;
  ctx.clearRect(0, 0, vw, vh);
  ctx.fillStyle = rim;
  for (const l of lobes) {
    const g = smooth(clamp01((t - l.delay) / l.grow));
    if (g <= 0) continue;
    const r = l.reach * l.size * g;
    blob(ox + Math.cos(l.ang) * l.reach * l.drift * g + 7, oy + Math.sin(l.ang) * l.reach * l.drift * g + 9, r, l.w, phase);
  }
  ctx.fillStyle = ink;
  for (const l of lobes) {
    const g = smooth(clamp01((t - l.delay) / l.grow));
    if (g <= 0) continue;
    const r = l.reach * l.size * g;
    blob(ox + Math.cos(l.ang) * l.reach * l.drift * g, oy + Math.sin(l.ang) * l.reach * l.drift * g, r, l.w, phase);
  }
  for (const s of sats) {
    const g = smooth(clamp01((t - s.delay) / (EXPAND * 0.6)));
    if (g <= 0) continue;
    ctx.beginPath();
    ctx.arc(ox + Math.cos(s.ang) * s.at * g, oy + Math.sin(s.ang) * s.at * g, s.r * (0.5 + 0.5 * g), 0, Math.PI * 2);
    ctx.fill();
  }
  if (!swapped && t >= EXPAND * 0.985) {
    swapped = true;
    onA = !onA;
    gsap.set(viewA, { autoAlpha: onA ? 1 : 0 });
    gsap.set(viewB, { autoAlpha: onA ? 0 : 1 });
  }
}

function spill(event) {
  if (playing) return;
  playing = true;
  swapped = false;
  ox = event.clientX;
  oy = event.clientY;
  const toDark = onA;
  ink = toDark ? '#191309' : '#f3ecdc';
  rim = toDark ? '#5b4426' : '#fffdf4';
  let maxCorner = 0;
  [[0, 0], [vw, 0], [0, vh], [vw, vh]].forEach(([x, y]) => {
    maxCorner = Math.max(maxCorner, Math.hypot(x - ox, y - oy));
  });
  plan(maxCorner);
  gsap.set(canvas, { autoAlpha: 1, opacity: 1 });
  proxy.t = 0;
  gsap
    .timeline({
      onComplete() {
        gsap.set(canvas, { autoAlpha: 0 });
        playing = false;
        swapped = false;
      },
    })
    .to(proxy, { t: EXPAND, duration: EXPAND, ease: 'none', onUpdate: draw })
    .to(canvas, { opacity: 0, duration: FADE, ease: 'power1.inOut' });
}

document.querySelector('[data-enter]').addEventListener('click', spill);
document.querySelector('[data-return]').addEventListener('click', spill);
