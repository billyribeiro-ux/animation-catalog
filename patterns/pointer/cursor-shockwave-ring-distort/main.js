/**
 * Shockwave through a dot field. Each click plants a ring that expands on an ease-out; the
 * crest carries a gaussian displacement profile, so dots near it are pushed radially
 * outward, enlarged and tinted toward cyan, and settle back once the wave has passed. The
 * whole state of a dot is a pure function of the wave's age, which keeps slow renderers
 * honest. While idle the field breathes gently so the page never looks frozen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 38; // horizontal spacing of the dot field, px
const ROW = 34; // vertical spacing of the dot field, px
const RING_LIFE = 2.2; // seconds the wave takes to cross the field
const WAVE_W = 60; // gaussian width of the crest, px
const AMOUNT = 34; // peak displacement at the crest, px
const MAX_RINGS = 4; // waves kept in flight at once
const BASE = [141, 154, 170]; // resting dot colour
const HOT = [103, 232, 249]; // crest colour
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pulsesEl = document.querySelector('[data-pulses]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LEVELS = [];
for (let i = 0; i <= 10; i++) {
  const m = i / 10;
  LEVELS.push(`rgb(${Math.round(BASE[0] + (HOT[0] - BASE[0]) * m)}, ${Math.round(BASE[1] + (HOT[1] - BASE[1]) * m)}, ${Math.round(BASE[2] + (HOT[2] - BASE[2]) * m)})`);
}

let W = 1;
let H = 1;
let maxR = 100;
let dots = [];
const rings = [];
let pulses = 0;
let lastT = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maxR = Math.hypot(W, H) * 0.52;
  dots = [];
  let row = 0;
  for (let y = ROW * 0.7; y < H; y += ROW, row++) {
    for (let x = GRID * 0.7 + (row % 2) * GRID * 0.45; x < W; x += GRID) {
      dots.push({ x, y });
    }
  }
}

function ease(p) {
  return 1 - (1 - p) ** 3;
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);

  // the crest itself, as a faint circle under the dots
  for (const r of rings) {
    const p = (t - r.t) / RING_LIFE;
    if (p <= 0 || p >= 1) continue;
    ctx.strokeStyle = `rgba(103, 232, 249, ${(0.1 * (1 - p)).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.max * ease(p), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    if (t - rings[i].t >= RING_LIFE) rings.splice(i, 1);
  }

  for (const d of dots) {
    let ox = 0;
    let oy = 0;
    let glow = 0;
    for (const r of rings) {
      const p = (t - r.t) / RING_LIFE;
      if (p <= 0 || p >= 1) continue;
      const dx = d.x - r.x;
      const dy = d.y - r.y;
      const dist = Math.hypot(dx, dy) || 1;
      const crest = r.max * ease(p);
      const dd = dist - crest;
      const g = Math.exp(-(dd * dd) / (2 * WAVE_W * WAVE_W)) * (1 - p);
      if (g > 0.004) {
        const push = g * AMOUNT * (1 - p);
        ox += (dx / dist) * push;
        oy += (dy / dist) * push;
        glow += g;
      }
    }
    // idle breathing so the field is never frozen
    ox += Math.sin(t * 1.5 + (d.x + d.y) * 0.011) * 1.2;
    oy += Math.cos(t * 1.2 + (d.x - d.y) * 0.009) * 1.2;
    const m = Math.min(1, glow);
    const size = 1.8 + 2.8 * m;
    ctx.fillStyle = LEVELS[Math.round(m * 10)];
    ctx.globalAlpha = 0.5 + 0.5 * m;
    ctx.fillRect(d.x + ox - size / 2, d.y + oy - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  render(now);
  lastT = now / 1000;
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', (e) => {
  rings.push({ x: e.clientX, y: e.clientY, t: lastT, max: maxR });
  if (rings.length > MAX_RINGS) rings.shift();
  pulses += 1;
  pulsesEl.textContent = String(pulses);
});

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
