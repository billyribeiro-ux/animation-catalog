/**
 * Layered golden-amber sand dune crests drifting in horizontal parallax with wind-grain streaks.
 *
 * Six ridge layers combine harmonic dune silhouettes, backlit sunlit crest highlights and subtle
 * ripple striations, while fine wind-blown sand streaks ride the ridge-aligned air stream.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAYER_COUNT = 6; // atmospheric depth layers of sand dunes
const DRIFT_SPEED = 52; // base foreground horizontal drift speed in px/s
const GRAIN_COUNT = 220; // fine wind-blown sand streaks
const WIND_SPEED = 360; // average horizontal grain speed in px/s
const RIPPLE_LINES = 5; // subtle wind-carved contour lines per dune slope
const SKY_COLORS = ['#f8ebd2', '#f2d4a2', '#e4ab6a'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let skyGrad = null;
let sunGlow = null;

let rngState = 92817;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const LAYERS = Array.from({ length: LAYER_COUNT }, (_, i) => {
  const depth = i / (LAYER_COUNT - 1); // 0 = far horizon, 1 = foreground
  const r = Math.round(230 - depth * 124);
  const g = Math.round(170 - depth * 112);
  const b = Math.round(102 - depth * 74);
  const hiR = Math.min(255, r + 38);
  const hiG = Math.min(255, g + 34);
  const hiB = Math.min(255, b + 22);
  return {
    depth,
    baseY: 0.44 + depth * 0.43,
    amp: 26 + depth * 44,
    freq1: 0.0022 + (1 - depth) * 0.0014,
    freq2: 0.0054 + depth * 0.0026,
    speed: DRIFT_SPEED * (0.18 + depth * 0.92),
    phase: i * 1.9 + 0.7,
    fill: `rgb(${r}, ${g}, ${b})`,
    crest: `rgba(${hiR}, ${hiG}, ${hiB}, ${(0.48 + depth * 0.32).toFixed(2)})`,
    shadow: `rgba(62, 26, 8, ${(0.08 + depth * 0.14).toFixed(2)})`,
  };
});

const grains = Array.from({ length: GRAIN_COUNT }, () => ({
  x: rand(),
  y: 0.36 + rand() * 0.64,
  len: 14 + rand() * 44,
  speed: 0.65 + rand() * 0.85,
  amp: 4 + rand() * 14,
  freq: 1.5 + rand() * 2.4,
  phase: rand() * Math.PI * 2,
  alpha: 0.16 + rand() * 0.42,
  width: 0.8 + rand() * 1.1,
}));

function duneHeight(layer, x, t) {
  const sx = x + t * layer.speed;
  const w1 = Math.sin(sx * layer.freq1 + layer.phase);
  const w2 = Math.sin(sx * layer.freq2 - layer.phase * 1.4) * 0.42;
  const ridge = Math.abs(Math.sin(sx * layer.freq1 * 0.52 + layer.phase * 0.6));
  return height * layer.baseY - (w1 * 0.55 + w2 * 0.35 + (1 - ridge) * 0.45) * layer.amp;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  skyGrad.addColorStop(0, SKY_COLORS[0]);
  skyGrad.addColorStop(0.55, SKY_COLORS[1]);
  skyGrad.addColorStop(1, SKY_COLORS[2]);

  sunGlow = ctx.createRadialGradient(
    width * 0.78,
    height * 0.24,
    10,
    width * 0.78,
    height * 0.24,
    width * 0.46
  );
  sunGlow.addColorStop(0, 'rgba(255, 250, 232, 0.82)');
  sunGlow.addColorStop(0.35, 'rgba(255, 222, 160, 0.34)');
  sunGlow.addColorStop(1, 'rgba(255, 210, 140, 0)');
}

function render(now) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height);

  const step = Math.max(8, Math.round(width / 120));

  for (let l = 0; l < LAYERS.length; l++) {
    const layer = LAYERS[l];

    // Main dune silhouette body.
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + step; x += step) {
      ctx.lineTo(x, duneHeight(layer, x, now));
    }
    ctx.lineTo(width + step, height);
    ctx.closePath();
    ctx.fillStyle = layer.fill;
    ctx.fill();

    // Sunlit golden ridge crest line.
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const y = duneHeight(layer, x, now);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = layer.crest;
    ctx.lineWidth = 1.6 + layer.depth * 1.4;
    ctx.stroke();

    // Wind-carved horizontal sand ripples on the lee slope.
    ctx.strokeStyle = layer.shadow;
    ctx.lineWidth = 1;
    for (let r = 1; r <= RIPPLE_LINES; r++) {
      const yOff = r * (11 + layer.depth * 9);
      ctx.beginPath();
      for (let x = 0; x <= width + step; x += step * 2) {
        const base = duneHeight(layer, x, now) + yOff;
        const ripple = Math.sin((x + now * layer.speed * 1.25) * 0.025 + r * 1.3) * 3.5;
        if (x === 0) ctx.moveTo(x, base + ripple);
        else ctx.lineTo(x, base + ripple);
      }
      ctx.stroke();
    }

    // Interleave wind-blown sand streaks between mid and foreground dunes.
    if (l >= 2) {
      const perLayer = Math.floor(GRAIN_COUNT / (LAYERS.length - 2));
      const start = (l - 2) * perLayer;
      const end = l === LAYERS.length - 1 ? GRAIN_COUNT : start + perLayer;
      ctx.lineCap = 'round';
      for (let i = start; i < end; i++) {
        const g = grains[i];
        const px = ((g.x * width + now * WIND_SPEED * g.speed) % (width + 120)) - 60;
        const py = g.y * height + Math.sin(now * g.freq + g.phase + px * 0.008) * g.amp;
        const slope = Math.cos(now * g.freq + g.phase + px * 0.008) * 0.14;
        ctx.strokeStyle = `rgba(255, 241, 206, ${g.alpha.toFixed(2)})`;
        ctx.lineWidth = g.width;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + g.len, py + g.len * slope - 2.2);
        ctx.stroke();
      }
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
