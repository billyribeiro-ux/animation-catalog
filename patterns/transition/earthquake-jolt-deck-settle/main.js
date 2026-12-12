/**
 * Earthquake jolt → deck settle.
 *
 * One requestAnimationFrame loop computes every position from a single clock, the seconds
 * since the click. The whole page shakes on a decaying envelope, loose props rattle and hop,
 * dust jumps off the boards on ballistic arcs and settles back onto them, and the second view
 * swaps in under the peak of the jolt. Every position is a pure function of t, so the settle
 * lands exactly where the readout promises and the replay resets cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_AT = 0.85;      // s: the old face swaps for the new one, under the peak
const RAMP_START = 0.15;   // s: the rumble begins
const RAMP_END = 0.85;     // s: the jolt reaches full strength
const SETTLE_END = 1.95;   // s: shake and dust fully at rest
const JOLT_PX = 24;        // peak horizontal shake, px
const JOLT_DEG = 1.6;      // peak whole-page tilt, deg
const DUST_COUNT = 230;    // grains the jolt throws off the boards
const IDLE_SPECKS = 26;    // grains already resting on the deck
const DUST_COLORS = ['#ead9b6', '#dabd93', '#c8a87a', '#b78c52'];
const CHIP_COLOR = '#d96f32';
// -----------------------------------------------------------------------------------------------

const world = document.querySelector('[data-world]');
const canvas = document.querySelector('[data-dust]');
const ctx = canvas.getContext('2d');
const faceA = document.querySelector('[data-face-a]');
const faceB = document.querySelector('[data-face-b]');
const plateA = document.querySelector('[data-plate-a]');
const plateB = document.querySelector('[data-plate-b]');
const capA = document.querySelector('[data-cap-a]');
const capB = document.querySelector('[data-cap-b]');
const stateEls = [...document.querySelectorAll('[data-state]')];
const joltBtn = document.querySelector('.jolt-btn');
const replayBtn = document.querySelector('[data-replay]');

const props = [...document.querySelectorAll('.prop')].map((el, i) => ({
  el,
  base: el.dataset.base || '',
  f1: 34 + i * 6.3,
  f2: 27 + i * 5.1,
  p1: i * 2.1,
  p2: i * 1.3,
  hopAt: [0.6, 0.78, 0.95][i % 3],
  hopH: 22 + (i % 3) * 9,
}));

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const outCubic = (u) => 1 - (1 - u) ** 3;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let W = 1;
let H = 1;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resize).observe(canvas);
resize();

// Grains already resting on the boards before anything happens.
const idle = [];
{
  const rnd = mulberry32(7);
  for (let i = 0; i < IDLE_SPECKS; i++) {
    idle.push({
      x: 0.03 + rnd() * 0.94,
      y: 0.6 + rnd() * 0.34,
      r: 1.2 + rnd() * 1.8,
      a: 0.22 + rnd() * 0.3,
      c: DUST_COLORS[i % DUST_COLORS.length],
    });
  }
}

let dust = null;
function seedDust() {
  const rnd = mulberry32(20261212);
  dust = [];
  for (let i = 0; i < DUST_COUNT; i++) {
    const s = 0.2 + rnd() * 0.8;                              // leaves the boards
    const L = Math.min(0.45 + rnd() * 0.5, SETTLE_END - s);   // lands before the settle ends
    dust.push({
      s,
      L,
      x: 0.03 + rnd() * 0.94,
      y: 0.58 + rnd() * 0.36,
      h: 22 + rnd() * 120,
      vx: (rnd() - 0.5) * 96,
      r: 1.5 + rnd() * 2.6,
      chip: rnd() < 0.12,
      c: DUST_COLORS[Math.floor(rnd() * DUST_COLORS.length)],
    });
  }
}

function drawDust(t) {
  ctx.clearRect(0, 0, W, H);
  if (t === null) {
    for (const p of idle) {
      ctx.globalAlpha = p.a;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }
  for (const p of dust) {
    const age = t - p.s;
    if (age < 0) continue;
    const u = age / p.L;
    let x;
    let y;
    let a;
    if (u < 1) {
      x = p.x * W + p.vx * age;
      y = p.y * H - 4 * p.h * u * (1 - u);
      a = 0.85;
    } else {
      x = p.x * W + p.vx * p.L;
      y = p.y * H;
      a = 0.4;
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = p.chip ? CHIP_COLOR : p.c;
    if (p.chip) {
      ctx.fillRect(x, y, p.r + 2, p.r + 1);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function shakeAmp(t) {
  if (t <= RAMP_START || t >= SETTLE_END) return 0;
  if (t < RAMP_END) return JOLT_PX * outCubic((t - RAMP_START) / (RAMP_END - RAMP_START));
  return JOLT_PX * (1 - (t - RAMP_END) / (SETTLE_END - RAMP_END)) ** 1.15;
}

function phaseLabel(t) {
  if (t < 0.3) return 'CALM';
  if (t < 1.55) return 'JOLT';
  if (t < SETTLE_END) return 'SETTLING';
  return 'SETTLED';
}

let start = null;
let showingB = false;
let lastLabel = 'CALM';

function setShowB(on) {
  if (on === showingB) return;
  showingB = on;
  const gone = on ? 'hidden' : 'visible';
  const here = on ? 'visible' : 'hidden';
  faceA.style.visibility = gone;
  faceB.style.visibility = here;
  plateA.style.visibility = gone;
  plateB.style.visibility = here;
  capA.style.visibility = gone;
  capB.style.visibility = here;
}

function setLabel(label) {
  if (label === lastLabel) return;
  lastLabel = label;
  for (const el of stateEls) el.textContent = label;
}

function frame(nowMs) {
  if (start === null) {
    world.style.transform = 'none';
    for (const p of props) p.el.style.transform = p.base;
    setShowB(false);
    setLabel('CALM');
    drawDust(null);
    requestAnimationFrame(frame);
    return;
  }
  const t = (nowMs - start) / 1000; // seconds since the click — the page's only clock
  const amp = shakeAmp(t);
  if (amp <= 0) {
    world.style.transform = 'none';
    for (const p of props) p.el.style.transform = p.base;
  } else {
    const k = amp / JOLT_PX;
    const sx = amp * Math.sin(t * 43);
    const sy = amp * 0.62 * Math.sin(t * 57 + 1.7);
    const sr = JOLT_DEG * k * Math.sin(t * 31 + 0.6);
    world.style.transform =
      `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) rotate(${sr.toFixed(3)}deg)`;
    for (const p of props) {
      const ex = 26 * k * Math.sin(t * p.f1 + p.p1);
      const ey = 17 * k * Math.sin(t * p.f2 + p.p2);
      const hu = clamp01((t - p.hopAt) / 0.5);
      const hop = hu < 1 ? -p.hopH * 4 * hu * (1 - hu) : 0;
      const tw = hu < 1 ? 18 * hu : 0;
      p.el.style.transform =
        `${p.base} translate(${ex.toFixed(1)}px, ${(ey + hop).toFixed(1)}px) rotate(${tw.toFixed(1)}deg)`;
    }
  }
  setShowB(t >= SWAP_AT);
  setLabel(phaseLabel(t));
  drawDust(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

joltBtn.addEventListener('click', () => {
  if (start !== null) return;
  seedDust();
  start = performance.now();
});
replayBtn.addEventListener('click', () => {
  start = null;
});
