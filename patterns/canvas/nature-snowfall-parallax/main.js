/**
 * Three-layer parallax snowfall. Far, mid and near flakes fall at different speeds and
 * sizes, each swaying on its own phase, while a slow gust cycle pushes the whole sky
 * sideways. The dusk sky, moon and hill silhouettes are pre-rendered once; flakes are
 * batched arcs, with a soft sprite reserved for the nearest layer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = [
  { COUNT: 210, R: 1.5, SPEED: 24, SWAY: 9, ALPHA: 0.45, DRIFT: 0.45 },
  { COUNT: 130, R: 2.5, SPEED: 44, SWAY: 16, ALPHA: 0.7, DRIFT: 0.75 },
  { COUNT: 64, R: 4.6, SPEED: 76, SWAY: 26, ALPHA: 0.95, DRIFT: 1.15 },
];
const WIND_BASE = 16; // px/s of ambient crosswind
const GUST_AMP = 150; // extra px/s at the crest of a gust
const GUST_CYCLE = 8.4; // seconds from gust crest to crest
const FLUTTER = 0.32; // Hz of a flake's side-to-side sway
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const windEl = document.querySelector('[data-wind]');
const gustEl = document.querySelector('[data-gust]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
let softFlake = null;
let flakes = [];

function windAt(t) {
  const gust = Math.pow(Math.max(0, Math.sin((t * TAU) / GUST_CYCLE)), 3);
  return { wind: WIND_BASE + gust * GUST_AMP + Math.sin(t * 0.55) * 9, gust };
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  // Dusk sky, moon, two hill silhouettes with a tree line.
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0f1526');
  sky.addColorStop(0.52, '#20264a');
  sky.addColorStop(0.78, '#453a60');
  sky.addColorStop(1, '#141a30');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  const halo = g.createRadialGradient(width * 0.78, height * 0.2, 0, width * 0.78, height * 0.2, 120 * unit);
  halo.addColorStop(0, 'rgba(244, 236, 217, 0.85)');
  halo.addColorStop(0.18, 'rgba(244, 236, 217, 0.28)');
  halo.addColorStop(1, 'rgba(244, 236, 217, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, width, height);
  const ridge = (base, amp, phase, color) => {
    g.beginPath();
    g.moveTo(0, height);
    for (let x = 0; x <= width + 20; x += 20) {
      g.lineTo(x, height * base + Math.sin(x * 0.003 + phase) * height * amp + Math.sin(x * 0.011 + phase * 2) * height * amp * 0.4);
    }
    g.lineTo(width, height);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  ridge(0.74, 0.02, 2.1, '#1b2140');
  ridge(0.84, 0.024, 4.6, '#0e142a');
  const rand = mulberry(17);
  g.fillStyle = '#0b1122';
  for (let x = 10; x < width; x += 26 * unit) {
    const y = height * 0.84 + Math.sin(x * 0.005 + 4.6) * height * 0.024 + 6 * unit;
    const h = (10 + rand() * 20) * unit;
    g.beginPath();
    g.moveTo(x - 5 * unit, y + 2);
    g.lineTo(x, y - h);
    g.lineTo(x + 5 * unit, y + 2);
    g.closePath();
    g.fill();
  }

  // Soft flake sprite for the near layer.
  softFlake = document.createElement('canvas');
  softFlake.width = 64;
  softFlake.height = 64;
  const q = softFlake.getContext('2d');
  const grad = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(240, 245, 252, 1)');
  grad.addColorStop(0.45, 'rgba(240, 245, 252, 0.55)');
  grad.addColorStop(1, 'rgba(240, 245, 252, 0)');
  q.fillStyle = grad;
  q.fillRect(0, 0, 64, 64);

  flakes = LAYERS.map((cfg, li) => {
    const rand2 = mulberry(40 + li * 7);
    const x = new Float32Array(cfg.COUNT);
    const y = new Float32Array(cfg.COUNT);
    const phase = new Float32Array(cfg.COUNT);
    for (let i = 0; i < cfg.COUNT; i++) {
      x[i] = rand2() * width;
      y[i] = rand2() * height;
      phase[i] = rand2() * TAU;
    }
    return { cfg, x, y, phase };
  });
}

let last = 0;
let uiClock = 1;

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.2, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);

  const { wind, gust } = windAt(t);
  const flutter = t * TAU * FLUTTER;

  for (let li = 0; li < flakes.length; li++) {
    const { cfg, x, y, phase } = flakes[li];
    const push = wind * cfg.DRIFT * dt;
    if (li === flakes.length - 1) {
      ctx.globalAlpha = cfg.ALPHA;
      const r = cfg.R * unit;
      for (let i = 0; i < cfg.COUNT; i++) {
        let fy = y[i] + cfg.SPEED * (1 + 0.25 * Math.sin(t * 0.6 + phase[i])) * dt;
        let fx = x[i] + push;
        if (fy > height + 14) {
          fy -= height + 28;
          fx = Math.random() * width;
        }
        if (fx < -40) fx += width + 80;
        else if (fx > width + 40) fx -= width + 80;
        x[i] = fx;
        y[i] = fy;
        const dx = fx + Math.sin(flutter + phase[i]) * cfg.SWAY * unit;
        ctx.drawImage(softFlake, dx - r * 2, fy - r * 2, r * 4, r * 4);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.beginPath();
      const r = cfg.R * unit;
      for (let i = 0; i < cfg.COUNT; i++) {
        let fy = y[i] + cfg.SPEED * (1 + 0.25 * Math.sin(t * 0.6 + phase[i])) * dt;
        let fx = x[i] + push;
        if (fy > height + 14) {
          fy -= height + 28;
          fx = Math.random() * width;
        }
        if (fx < -40) fx += width + 80;
        else if (fx > width + 40) fx -= width + 80;
        x[i] = fx;
        y[i] = fy;
        const dx = fx + Math.sin(flutter + phase[i]) * cfg.SWAY * unit;
        ctx.moveTo(dx + r, fy);
        ctx.arc(dx, fy, r, 0, TAU);
      }
      ctx.fillStyle = 'rgba(238, 243, 250, ' + cfg.ALPHA + ')';
      ctx.fill();
    }
  }

  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    windEl.textContent = (Math.max(0, wind) / 34).toFixed(1) + ' m/s';
    gustEl.style.transform = 'scaleX(' + gust.toFixed(3) + ')';
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
