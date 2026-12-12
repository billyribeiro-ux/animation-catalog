/**
 * Travertine terraces. A hot spring overflows rim by rim: each calcite terrace grows in,
 * water fills it, and microbial mats band the pool from a scalding blue core to an orange
 * skirt, while spills bridge the steps and steam drifts off the warm water. Every frame is
 * a pure function of the clock, so the time-lapse loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TERRACES = 6; // pools in the cascade
const GROW_START = 0.15; // seconds before the first rim starts building
const GROW_STEP = 1.05; // seconds between one terrace and the next
const GROW_TIME = 2.4; // seconds one terrace takes to build and fill
const HOLD = 4.2; // seconds the finished apron holds before the fade
const FADE = 0.9; // seconds of fade, then the time-lapse restarts
const STEAM = 26; // steam wisps over the warm pools
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageLabel = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);

const BUILD_END = GROW_START + (TERRACES - 1) * GROW_STEP + GROW_TIME;
const LOOP = BUILD_END + HOLD + FADE;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const mix = (a, b, t) => a + (b - a) * t;
const channel = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
const tint = (a, b, t) => `rgb(${Math.round(mix(channel(a, 0), channel(b, 0), t))},${Math.round(mix(channel(a, 1), channel(b, 1), t))},${Math.round(mix(channel(a, 2), channel(b, 2), t))})`;

function makeSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const s = c.getContext('2d');
  const g = s.createRadialGradient(48, 48, 2, 48, 48, 47);
  g.addColorStop(0, `rgba(${rgb},0.8)`);
  g.addColorStop(0.45, `rgba(${rgb},0.28)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  s.fillStyle = g;
  s.fillRect(0, 0, 96, 96);
  return c;
}
const STEAM_SPRITE = makeSprite('146, 168, 178');
const VENT_SPRITE = makeSprite('86, 196, 226');

let W = 1, H = 1, pools = [], bg = null, vignette = null;
const wisps = [];
for (let i = 0; i < STEAM; i++) {
  wisps.push({
    ti: i < 9 ? 0 : i < 15 ? 1 : (i * 5) % TERRACES,
    fx: Math.sin(i * 12.9898) * 0.62,
    rise: 0.052 + (i % 5) * 0.013,
    sway: 12 + (i % 4) * 8,
    freq: 0.5 + (i % 3) * 0.22,
    ph: i * 2.399,
    size: 0.05 + (i % 4) * 0.018,
  });
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pools = [];
  for (let i = 0; i < TERRACES; i++) {
    const u = i / (TERRACES - 1);
    pools.push({
      x: W * (0.72 - 0.1 * i),
      y: H * (0.16 + 0.13 * i),
      rx: W * (0.185 + 0.021 * i),
      ry: H * (0.055 + 0.012 * i),
      start: GROW_START + i * GROW_STEP,
      core: tint('#eafcff', '#6fb5cf', u),
      mid: tint('#49c4e2', '#c98e2e', u),
      skirt: tint('#d4e4c9', '#cf5a14', u),
      rim: tint('#fbf6ea', '#e0c9a2', u),
    });
  }
  bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f2ead9');
  bg.addColorStop(0.6, '#ecdcc2');
  bg.addColorStop(1, '#e3d2b4');
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.38, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.6);
  vignette.addColorStop(0, 'rgba(96, 66, 34, 0)');
  vignette.addColorStop(1, 'rgba(96, 66, 34, 0.26)');
}

const grow = (t, p) => smooth((t - p.start) / GROW_TIME);
const fillLevel = (t, p) => smooth((t - p.start - GROW_TIME * 0.42) / (GROW_TIME * 0.72));

let lastStage = '';

function render(nowMs) {
  const clock = (nowMs / 1000) % LOOP;
  const fade = clock > LOOP - FADE ? clamp01(1 - (clock - (LOOP - FADE)) / FADE) : 1;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const vent = pools[0];
  const halo = vent.rx * 5.4;
  ctx.globalAlpha = (0.22 + 0.2 * grow(clock, vent)) * fade;
  ctx.drawImage(VENT_SPRITE, vent.x - halo / 2, vent.y - halo / 2, halo, halo);
  ctx.globalAlpha = 1;

  for (let i = 0; i < TERRACES; i++) {
    const p = pools[i];
    const gr = grow(clock, p);
    if (gr <= 0) continue;
    const wa = fillLevel(clock, p);
    const rx = p.rx * (0.22 + 0.78 * gr) * (1 + 0.012 * Math.sin(clock * 1.4 + i * 2.1));
    const ry = p.ry * (0.22 + 0.78 * gr) * (1 + 0.02 * Math.sin(clock * 1.7 + i * 1.3));

    ctx.globalAlpha = 0.4 * gr * fade;
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath();
    ctx.ellipse(p.x + 5, p.y + H * 0.015, rx * 1.05, ry * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = gr * fade;
    ctx.fillStyle = p.rim;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry * 1.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 90, 50, 0.2)';
    ctx.lineWidth = Math.max(1, H * 0.005);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.9, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = p.skirt;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.93, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.mid;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * (0.34 + 0.28 * wa), ry * (0.38 + 0.3 * wa), 0, 0, Math.PI * 2);
    ctx.fill();
    if (wa > 0.1) {
      ctx.globalAlpha = clamp01((wa - 0.1) / 0.55) * fade;
      ctx.fillStyle = p.core;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.34 * wa, ry * 0.38 * wa, 0, 0, Math.PI * 2);
      ctx.fill();
      if (i === 0) {
        ctx.fillStyle = '#fdfeff';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx * 0.14, ry * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = Math.max(1.2, H * 0.004);
      const a0 = clock * 0.8 + i * 1.9;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.5, ry * 0.56, 0, a0, a0 + 1.05);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  for (let i = 0; i < TERRACES - 1; i++) {
    const a = pools[i];
    const b = pools[i + 1];
    const flow = smooth((clock - a.start - GROW_TIME * 0.7) / (GROW_TIME * 0.5));
    if (flow <= 0) continue;
    const gb = grow(clock, b);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const x1 = a.x + Math.cos(ang) * a.rx * 0.78;
    const y1 = a.y + Math.sin(ang) * a.ry * 1.1;
    const x2 = b.x - Math.cos(ang) * b.rx * 0.5 * Math.max(0.35, gb);
    const y2 = b.y - Math.sin(ang) * b.ry * 1.2;
    ctx.globalAlpha = flow * fade;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(47, 179, 216, 0.9)';
    ctx.lineWidth = Math.max(2.5, H * 0.011);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + Math.sin(clock * 2.2 + i * 2) * 6, (y1 + y2) / 2 + 7, x2, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = Math.max(1.2, H * 0.004);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }

  for (let i = 0; i < STEAM; i++) {
    const s = wisps[i];
    const p = pools[s.ti];
    const gr = grow(clock, p);
    if (gr < 0.25) continue;
    const ph = (clock * s.rise * 2.1 + s.ph) % 1;
    const x = p.x + s.fx * p.rx + Math.sin(clock * s.freq + s.ph * 3) * s.sway * (0.35 + ph);
    const y = p.y - ph * H * 0.4 - 6;
    const size = s.size * H * (0.7 + ph);
    ctx.globalAlpha = 0.16 * Math.sin(ph * Math.PI) * gr * fade;
    ctx.drawImage(STEAM_SPRITE, x - size / 2, y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;

  // Soft haze under the copy block keeps the terraces and their rims out of the text column.
  ctx.save();
  ctx.translate(W * 0.223, H * 0.458);
  ctx.scale(W * 0.297, H * 0.174);
  const haze = ctx.createRadialGradient(0, 0, 0.62, 0, 0, 1);
  haze.addColorStop(0, 'rgba(242, 234, 217, 1)');
  haze.addColorStop(1, 'rgba(242, 234, 217, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-1.05, -1.05, 2.1, 2.1);
  ctx.restore();

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  if (fade < 1) {
    ctx.fillStyle = `rgba(242, 234, 217, ${1 - fade})`;
    ctx.fillRect(0, 0, W, H);
  }

  let grown = 0;
  for (let i = 0; i < TERRACES; i++) if (clock > pools[i].start + GROW_TIME * 0.5) grown++;
  const stage = grown <= 1 ? 'Vent pooling · first rim forming' : grown < TERRACES ? `Overflow · step ${grown} of ${TERRACES} building` : 'Apron set · microbial mats banding';
  if (stage !== lastStage) {
    stageLabel.textContent = stage;
    lastStage = stage;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
