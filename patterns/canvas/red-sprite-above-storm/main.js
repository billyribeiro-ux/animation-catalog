/**
 * Red sprite above a distant thunderstorm.
 *
 * The whole event is a pure function of a loop clock: the anvil's ambient glow, the sprite
 * ignition, the crown bloom, the hanging filaments and their fade, then the lightning echo
 * that answers inside the storm tops. Any moment can be warmed up, seeked or looped.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.0; // seconds in one storm-and-sprite cycle
const IGNITE = 1.6; // loop time the sprite ignites
const CROWN_T = 0.6; // seconds the crown takes to bloom
const GROW_T = 1.0; // seconds the filaments take to reach full length
const FADE_START = 2.6; // loop time the filaments begin to fade
const FADE_T = 0.85; // seconds the fade takes
const ECHO_AT = 3.05; // loop time the lightning echo begins
const ECHO_RISE = 0.45; // seconds to full echo brightness
const ECHO_FALL = 2.3; // seconds for the echo to decay
const SPRITE_X = 0.63; // sprite centre, share of width
const CROWN_Y = 0.17; // crown centre, share of height
const CROWN_R = 0.085; // crown radius, share of height
const TENDRIL_MAX = 0.5; // longest filament, share of height
const FILAMENTS = 22; // tendrils in the jellyfish
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const stageEl = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let sky = null;
let clouds = null;
let crownGlow = null;
let echoGlow = null;
let bolt = [];
let lastStage = '';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (p) => 1 - (1 - p) ** 3;
const smooth = (p) => p * p * (3 - 2 * p);
const win = (t, start, dur) => Math.sin(Math.PI * clamp01((t - start) / dur));

function glowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function buildSky() {
  sky = document.createElement('canvas');
  sky.width = Math.round(W * DPR);
  sky.height = Math.round(H * DPR);
  const g = sky.getContext('2d');
  g.scale(DPR, DPR);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#040913');
  grad.addColorStop(0.5, '#0a142e');
  grad.addColorStop(0.78, '#13234a');
  grad.addColorStop(1, '#1a2c55');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  let seed = 9;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 140; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.62;
    if (x < W * 0.46 && y < H * 0.58) continue; // keep the copy block clear
    g.fillStyle = `rgba(210, 226, 255, ${0.2 + rand() * 0.6})`;
    g.beginPath();
    g.arc(x, y, rand() < 0.12 ? 1.5 : 0.9, 0, Math.PI * 2);
    g.fill();
  }
}

function puffBand(g, topY, amp, color, seedStart) {
  let seed = seedStart;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = color;
  g.fillRect(0, topY + amp * 0.35, W, H - topY);
  let x = -0.05 * W;
  while (x < W + 0.05 * W) {
    const r = (0.03 + rand() * 0.045) * W;
    g.beginPath();
    g.arc(x, topY + rand() * amp, r, 0, Math.PI * 2);
    g.fill();
    x += r * 1.35;
  }
}

function buildClouds() {
  clouds = document.createElement('canvas');
  clouds.width = Math.round(W * DPR);
  clouds.height = Math.round(H * DPR);
  const g = clouds.getContext('2d');
  g.scale(DPR, DPR);
  puffBand(g, H * 0.66, H * 0.06, 'rgba(50, 72, 118, 0.9)', 31);
  puffBand(g, H * 0.705, H * 0.045, 'rgba(104, 138, 196, 0.5)', 57); // moonlit tops
  puffBand(g, H * 0.73, H * 0.05, '#0a1226', 83);
  g.fillStyle = '#0a1226'; // anvil spread on the left
  g.beginPath();
  g.ellipse(W * 0.22, H * 0.72, W * 0.24, H * 0.035, 0, 0, Math.PI * 2);
  g.fill();
  let seed = 141; // rain curtains under the anvil
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  g.fillStyle = 'rgba(96, 128, 182, 0.14)';
  for (let i = 0; i < 12; i++) {
    g.fillRect(rand() * W * 0.5, H * 0.76, 6 + rand() * 12, H * (0.1 + rand() * 0.16));
  }
}

function buildBolt() {
  bolt = [[W * 0.52, H * 0.72]];
  let x = W * 0.52;
  let y = H * 0.72;
  for (const [dx, dy] of [[0.02, 0.035], [-0.016, 0.03], [0.012, 0.03], [-0.008, 0.028]]) {
    x += dx * W;
    y += dy * H;
    bolt.push([x, y]);
  }
}

function buildGlows() {
  crownGlow = glowSprite(256, [
    [0, 'rgba(255, 130, 160, 0.95)'],
    [0.22, 'rgba(255, 80, 140, 0.55)'],
    [0.55, 'rgba(215, 45, 125, 0.18)'],
    [1, 'rgba(160, 20, 100, 0)'],
  ]);
  echoGlow = glowSprite(256, [
    [0, 'rgba(225, 240, 255, 0.95)'],
    [0.3, 'rgba(170, 205, 255, 0.5)'],
    [0.65, 'rgba(120, 160, 230, 0.16)'],
    [1, 'rgba(90, 130, 210, 0)'],
  ]);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSky();
  buildClouds();
  buildGlows();
  buildBolt();
}
new ResizeObserver(layout).observe(hero);
layout();

function blit(img, cx, cy, w, h, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const crownP = easeOut(clamp01((t - IGNITE) / CROWN_T));
  const tendrilP = easeOut(clamp01((t - IGNITE) / GROW_T));
  const fade = 1 - smooth(clamp01((t - FADE_START) / FADE_T));
  const hold = 1 - smooth(clamp01((t - 4.4) / 1.4)); // crown lingers, then dissipates
  const echo = Math.min(clamp01((t - ECHO_AT) / ECHO_RISE), 1 - clamp01((t - ECHO_AT - ECHO_RISE) / ECHO_FALL));
  const sx = W * SPRITE_X;
  const crownY = H * CROWN_Y;
  const crownR = H * CROWN_R * (0.55 + 0.45 * crownP);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(sky, 0, 0, W, H);

  // Ambient storm pulses, then the cloud bank over them.
  ctx.globalCompositeOperation = 'screen';
  blit(echoGlow, W * 0.3, H * 0.8, W * 0.34, H * 0.3, win(t, 0.35, 0.9) * 0.2);
  blit(echoGlow, W * 0.76, H * 0.84, W * 0.3, H * 0.26, win(t, 4.5, 0.85) * 0.14);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(clouds, 0, 0, W, H);

  // The lightning echo lights the bank from inside.
  ctx.globalCompositeOperation = 'screen';
  if (echo > 0.01) {
    blit(echoGlow, W * 0.52, H * 0.8, W * 0.62, H * 0.42, echo * 0.9);
    blit(echoGlow, W * 0.68, H * 0.86, W * 0.34, H * 0.26, echo * 0.5);
    ctx.globalAlpha = Math.min(1, echo * 1.2);
    ctx.strokeStyle = 'rgba(225, 242, 255, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bolt[0][0], bolt[0][1]);
    for (let i = 1; i < bolt.length; i++) ctx.lineTo(bolt[i][0], bolt[i][1]);
    ctx.stroke();
    ctx.globalAlpha = echo * 0.4;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The sprite: ignition burst, glowing crown, hanging jellyfish filaments.
  if (crownP > 0.001) {
    const crownA = crownP * (0.35 + 0.65 * fade) * hold;
    blit(crownGlow, sx, crownY, crownR * 5.2, crownR * 5.2, crownA);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 190, 215, ${0.75 * crownA})`;
    for (let i = 0; i < 9; i++) {
      const f = (i / 8) * 2 - 1; // beaded lower edge of the crown
      ctx.beginPath();
      ctx.arc(sx + f * crownR * 0.95, crownY + crownR * 0.45 - Math.abs(f) * crownR * 0.16, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < FILAMENTS; i++) {
      const f = (i / (FILAMENTS - 1)) * 2 - 1;
      const lenNorm = 0.45 + 0.55 * Math.cos(f * 1.05);
      const a = fade * (0.45 + 0.55 * lenNorm);
      if (a <= 0.03) continue;
      const x0 = sx + f * crownR * 1.1;
      const y0 = crownY + crownR * 0.5;
      const L = TENDRIL_MAX * H * lenNorm * tendrilP;
      const sway = Math.sin(t * 1.35 + i * 1.71) * 14 * (0.35 + 0.65 * tendrilP);
      const ex = x0 + f * crownR * 0.5 + sway;
      const ey = y0 + L;
      const cx1 = x0 + f * crownR * 0.15 + sway * 0.35;
      const cy1 = y0 + L * 0.45;
      ctx.strokeStyle = `rgba(255, 92, 157, ${0.8 * a})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, ex, ey);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 176, 214, ${0.45 * a})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx1, cy1, ex, ey);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 205, 232, ${0.65 * a})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    const burst = 1 - clamp01((t - IGNITE) / 0.4);
    if (burst > 0 && t >= IGNITE) {
      const br = crownR * (0.5 + 1.6 * (1 - burst));
      blit(echoGlow, sx, crownY, br * 3, br * 3, burst * 0.9);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const stageName =
    t < IGNITE ? 'ANVIL QUIET' : t < FADE_START ? 'SPRITE IN BLOOM' : t < ECHO_AT + 0.4 ? 'FILAMENTS FADING' : 'LIGHTNING ECHO';
  if (stageName !== lastStage) {
    lastStage = stageName;
    stageEl.textContent = stageName;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
