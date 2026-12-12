/**
 * Waterslide decal → slide and settle.
 *
 * The incoming page arrives as a wet decal: a cream film slides in off its soaked backing
 * paper, wrinkles and sheen smooth out as the old basin drains beneath it, and the sheet
 * settles flat as the new page. Water droplets are squeezed out ahead of the film's bottom
 * edge and drip down the old tiles. One clock — seconds since the click — drives every
 * position, so the settle lands exactly where the readout promises.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SOAK_END = 0.5;      // s: the sheet is wet and waiting at the lower right
const FLY_START = 0.5;     // s: the slide begins
const FLY_END = 2.15;      // s: the film reaches the full viewport
const SETTLE_END = 2.4;    // s: wrinkles, sheen and water all gone
const START_X = 2;         // film centre offset in vw at the start pose
const START_Y = 10;        // film centre offset in vh at the start pose
const ENTER_X = 28;        // film centre offset it enters from, vw
const ENTER_Y = 38;        // film centre offset it enters from, vh
const START_S = 0.42;      // film scale at the start pose
const START_R = -6;        // film tilt at the start pose, deg
const LINER_LAG = 0.18;    // s: how far the backing paper trails the film
const LINER_EXIT = 1.15;   // s: the spent paper slides away
const DROPLETS = 70;
// -----------------------------------------------------------------------------------------------

const decal = document.querySelector('[data-decal]');
const liner = document.querySelector('[data-liner]');
const wrinkles = document.querySelector('[data-wrinkles]');
const sheen = document.querySelector('[data-sheen]');
const sheenBand = document.querySelector('[data-sheen-band]');
const mast = document.querySelector('[data-mast]');
const plateInner = document.querySelector('[data-plate-old]');
const cardInner = document.querySelector('[data-card-old]');
const canvas = document.querySelector('[data-wet]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const slideBtn = document.querySelector('.slide-btn');
const replayBtn = document.querySelector('[data-replay]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const outCubic = (u) => 1 - (1 - u) ** 3;
const inOutCubic = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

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

// Where the film's bottom edge sweeps, as a fraction of the flight: (31vw,81vh) → (2vw,97vh).
const band = (u) => ({ x: (31 - 29 * u) / 100, y: (81 + 16 * u) / 100 });
function bandU(t) {
  return clamp01((t - 0.6) / 1.3);
}
function flightP(t) {
  if (t <= FLY_START) return 0;
  return inOutCubic(clamp01((t - FLY_START) / (FLY_END - FLY_START)));
}

let drops = null;
function seedDrops() {
  const rnd = mulberry32(991);
  drops = [];
  for (let i = 0; i < DROPLETS; i++) {
    drops.push({
      b: 0.55 + rnd() * 1.0,
      jx: (rnd() - 0.5) * 0.06,
      jy: rnd() * 0.02,
      fall: 0.06 + rnd() * 0.06,
      r: 1.6 + rnd() * 2.8,
    });
  }
}

function drawWet(t) {
  ctx.clearRect(0, 0, W, H);
  if (t === null || !drops) return;
  // The wet trail the film leaves under its bottom edge.
  if (t > 0.5 && t < SETTLE_END) {
    const a = 0.15 * (1 - clamp01((t - 1.6) / 0.6));
    if (a > 0.01) {
      const p1 = band(bandU(Math.max(0.55, t - 0.3)));
      const p2 = band(bandU(t));
      ctx.strokeStyle = `rgba(150, 220, 230, ${a.toFixed(3)})`;
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.x * W, p1.y * H + 0.05 * H);
      ctx.lineTo(p2.x * W, p2.y * H + 0.05 * H);
      ctx.stroke();
    }
  }
  for (const d of drops) {
    const age = t - d.b;
    if (age < 0 || t >= SETTLE_END) continue;
    const bu = bandU(d.b);
    const src = band(bu);
    const sx = (src.x + d.jx) * W;
    const sy = src.y * H + 0.05 * H + d.jy * H;
    const cap = d.fall * H;
    const dy = Math.min(cap, 260 * age + 500 * age * age);
    const landAge = (-260 + Math.sqrt(260 * 260 + 4 * 500 * cap)) / (2 * 500);
    const a = 0.85 * (1 - clamp01((age - landAge) / 0.35));
    if (a <= 0.01) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(214, 242, 246, 0.95)';
    ctx.beginPath();
    ctx.arc(sx, sy + dy, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(sx - d.r * 0.3, sy + dy - d.r * 0.35, d.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function filmPose(t) {
  if (t === null || t <= 0) return null;
  if (t < FLY_START) {
    const u = outCubic(clamp01(t / SOAK_END));
    return {
      x: ENTER_X + (START_X - ENTER_X) * u,
      y: ENTER_Y + (START_Y - ENTER_Y) * u,
      s: START_S,
      r: START_R,
      p: 0,
    };
  }
  const p = flightP(t);
  return {
    x: START_X * (1 - p),
    y: START_Y * (1 - p),
    s: START_S + (1 - START_S) * p,
    r: START_R * (1 - p),
    p,
  };
}

function drain(el, a, b, t) {
  const u = clamp01((t - a) / (b - a));
  const e = u * u;
  el.style.opacity = (1 - e).toFixed(3);
  el.style.transform = `translateY(${(9 * e).toFixed(2)}vh)`;
  el.style.visibility = u >= 1 ? 'hidden' : 'visible';
}

function resetDrain(el) {
  el.style.opacity = '1';
  el.style.transform = 'translateY(0)';
  el.style.visibility = 'visible';
}

function phaseLabel(t) {
  if (t < SOAK_END) return 'SOAKING';
  if (t < FLY_END) return 'SLIDING';
  if (t < SETTLE_END) return 'SETTLING';
  return 'SETTLED';
}

let start = null;
let lastLabel = 'READY';
let lastRadiusStr = '';

function setLabel(label) {
  if (label === lastLabel) return;
  lastLabel = label;
  stateEl.textContent = label;
}

function frame(nowMs) {
  const t = start === null ? null : (nowMs - start) / 1000; // seconds since the click

  if (t === null) {
    decal.style.visibility = 'hidden';
    liner.style.visibility = 'hidden';
    decal.removeAttribute('data-flat');
    lastRadiusStr = '';
    resetDrain(mast);
    resetDrain(plateInner);
    resetDrain(cardInner);
    setLabel('READY');
    drawWet(null);
    requestAnimationFrame(frame);
    return;
  }

  const pose = filmPose(t);
  if (!pose) {
    decal.style.visibility = 'hidden';
    liner.style.visibility = 'hidden';
  } else {
    decal.style.visibility = 'visible';
    decal.style.transform =
      `translate(${pose.x.toFixed(2)}vw, ${pose.y.toFixed(2)}vh) ` +
      `rotate(${pose.r.toFixed(2)}deg) scale(${pose.s.toFixed(4)})`;
    const ru = clamp01((t - 2.0) / 0.3);
    const rStr = `${(28 * (1 - ru)).toFixed(1)}px`;
    if (rStr !== lastRadiusStr) {
      lastRadiusStr = rStr;
      decal.style.borderRadius = rStr;
    }
    if (t >= 2.2) decal.setAttribute('data-flat', '');
    else decal.removeAttribute('data-flat');
    wrinkles.style.opacity = (0.55 * (1 - clamp01((t - 1.9) / 0.5))).toFixed(3);
    sheen.style.opacity = (0.9 * (1 - clamp01((t - 2.0) / 0.4))).toFixed(3);
    sheenBand.style.transform =
      `translateX(${(140 * (1 - pose.p) - 70).toFixed(1)}vw) skewX(-12deg)`;

    if (t < LINER_EXIT) {
      const lp = filmPose(Math.max(0.0001, t - LINER_LAG));
      liner.style.visibility = 'visible';
      liner.style.opacity = '1';
      liner.style.transform =
        `translate(${(lp.x + 1.5).toFixed(2)}vw, ${(lp.y + 2).toFixed(2)}vh) ` +
        `rotate(${lp.r.toFixed(2)}deg) scale(${(lp.s * 1.18).toFixed(4)})`;
    } else {
      const u = clamp01((t - LINER_EXIT) / 0.4);
      const lp = filmPose(LINER_EXIT - LINER_LAG);
      liner.style.visibility = u >= 1 ? 'hidden' : 'visible';
      liner.style.opacity = (1 - u).toFixed(3);
      liner.style.transform =
        `translate(${(lp.x + 1.5 + 20 * u).toFixed(2)}vw, ${(lp.y + 2 + 26 * u).toFixed(2)}vh) ` +
        `rotate(${(lp.r + 10 * u).toFixed(2)}deg) scale(${(lp.s * 1.18).toFixed(4)})`;
    }
  }

  drain(mast, 0.95, 1.25, t);
  drain(plateInner, 0.85, 1.2, t);
  drain(cardInner, 1.15, 1.5, t);

  setLabel(phaseLabel(t));
  drawWet(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

slideBtn.addEventListener('click', () => {
  if (start !== null) return;
  seedDrops();
  start = performance.now();
});
replayBtn.addEventListener('click', () => {
  start = null;
});
