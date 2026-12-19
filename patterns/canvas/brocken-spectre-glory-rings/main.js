/**
 * Brocken spectre with glory rings.
 *
 * A climber's shadow is cast on a drifting fog sea. On a loop clock the shadow magnifies with
 * distance into the giant silhouette, and soft concentric glory rings bloom around its head —
 * the observer's own anti-solar point — staying centred as the figure grows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.4; // seconds per cycle
const GROW_START = 1.0; // loop time the spectre starts magnifying
const GROW_T = 1.6; // seconds the magnification takes
const RINGS_AT = 2.45; // loop time the glory rings begin
const RING_T = 0.85; // seconds the rings take to bloom
const SPECTRE_MIN = 0.2; // spectre height at first, share of height
const SPECTRE_MAX = 0.52; // spectre height magnified, share of height
const SPECTRE_X = 0.62; // spectre position, share of width
const FOG_LINE = 0.88; // where the spectre stands, share of height
const CLIMBER_H = 0.17; // foreground climber height, share of height
const RING_R = 0.22; // outer glory radius, share of height
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chipEl = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let back = null;
let fogA = null;
let fogB = null;
let fogW = 1;
let glow = null;
let glory = null;
let lastChip = '';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (p) => p * p * (3 - 2 * p);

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

function buildBack() {
  back = document.createElement('canvas');
  back.width = Math.round(W * DPR);
  back.height = Math.round(H * DPR);
  const g = back.getContext('2d');
  g.scale(DPR, DPR);
  const skyG = g.createLinearGradient(0, 0, 0, H * 0.45);
  skyG.addColorStop(0, '#aec3dc');
  skyG.addColorStop(0.7, '#d4dbe2');
  skyG.addColorStop(1, '#ecdcd6');
  g.fillStyle = skyG;
  g.fillRect(0, 0, W, H * 0.45);
  const seaG = g.createLinearGradient(0, H * 0.4, 0, H);
  seaG.addColorStop(0, '#e3ded6');
  seaG.addColorStop(0.5, '#eef0ee');
  seaG.addColorStop(1, '#dde4e6');
  g.fillStyle = seaG;
  g.fillRect(0, H * 0.4, W, H * 0.6);
}

function buildFog(shadow) {
  const c = document.createElement('canvas');
  const fw = fogW;
  const fh = H * 0.62;
  c.width = Math.round(fw * DPR);
  c.height = Math.round(fh * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  let seed = shadow ? 97 : 61;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const n = shadow ? 42 : 110;
  for (let i = 0; i < n; i++) {
    const r = 30 + rand() * 95;
    const x = rand() * (fw + r * 2) - r;
    const y = fh * (0.25 + rand() * 0.75);
    const a = shadow ? 0.08 + rand() * 0.14 : 0.1 + rand() * 0.22;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, shadow ? `rgba(168, 178, 196, ${a})` : `rgba(250, 248, 244, ${a})`);
    grad.addColorStop(1, 'rgba(250, 248, 244, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function buildGlows() {
  glow = glowSprite(256, [
    [0, 'rgba(255, 236, 205, 0.85)'],
    [0.35, 'rgba(255, 214, 170, 0.38)'],
    [1, 'rgba(255, 200, 150, 0)'],
  ]);
  glory = glowSprite(512, [
    [0.0, 'rgba(255, 246, 228, 0)'],
    [0.34, 'rgba(255, 246, 228, 0.5)'],
    [0.44, 'rgba(255, 246, 228, 0)'],
    [0.52, 'rgba(150, 190, 255, 0.48)'],
    [0.56, 'rgba(255, 246, 228, 0)'],
    [0.63, 'rgba(160, 255, 180, 0.46)'],
    [0.67, 'rgba(255, 246, 228, 0)'],
    [0.74, 'rgba(255, 214, 130, 0.44)'],
    [0.78, 'rgba(255, 246, 228, 0)'],
    [0.85, 'rgba(255, 130, 115, 0.46)'],
    [0.9, 'rgba(255, 246, 228, 0)'],
  ]);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fogW = W + 240;
  buildBack();
  fogA = buildFog(false);
  fogB = buildFog(true);
  buildGlows();
}
new ResizeObserver(layout).observe(hero);
layout();

function blit(img, cx, cy, w, h, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function drawWrapped(img, off, y, alpha) {
  const w = img.width / DPR;
  const hpx = img.height / DPR;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, -off, y, w, hpx);
  ctx.drawImage(img, -off + w, y, w, hpx);
  ctx.globalAlpha = 1;
}

// One climber figure, reused for the real body and for its magnified shadow on the mist.
function figure(g, x, footY, h, fill) {
  const u = h;
  g.fillStyle = fill;
  g.strokeStyle = fill;
  g.beginPath(); // rear leg
  g.moveTo(x - 0.05 * u, footY);
  g.lineTo(x - 0.025 * u, footY - 0.4 * u);
  g.lineTo(x + 0.015 * u, footY - 0.4 * u);
  g.lineTo(x + 0.045 * u, footY);
  g.closePath();
  g.fill();
  g.beginPath(); // front leg, mid stride
  g.moveTo(x + 0.02 * u, footY);
  g.lineTo(x + 0.03 * u, footY - 0.4 * u);
  g.lineTo(x + 0.06 * u, footY - 0.38 * u);
  g.lineTo(x + 0.12 * u, footY - 0.02 * u);
  g.lineTo(x + 0.075 * u, footY);
  g.closePath();
  g.fill();
  g.beginPath(); // torso
  g.moveTo(x - 0.095 * u, footY - 0.38 * u);
  g.quadraticCurveTo(x - 0.115 * u, footY - 0.6 * u, x - 0.07 * u, footY - 0.74 * u);
  g.lineTo(x + 0.07 * u, footY - 0.74 * u);
  g.quadraticCurveTo(x + 0.115 * u, footY - 0.58 * u, x + 0.09 * u, footY - 0.38 * u);
  g.closePath();
  g.fill();
  g.beginPath(); // rucksack
  g.ellipse(x - 0.1 * u, footY - 0.66 * u, 0.05 * u, 0.075 * u, -0.15, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 0.02 * u, footY - 0.82 * u, 0.055 * u, 0.1 * u); // neck
  g.beginPath(); // head
  g.arc(x, footY - 0.88 * u, 0.078 * u, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 0.028 * u; // arm
  g.beginPath();
  g.moveTo(x + 0.05 * u, footY - 0.64 * u);
  g.lineTo(x + 0.13 * u, footY - 0.42 * u);
  g.stroke();
  g.lineWidth = 0.012 * u; // pole
  g.beginPath();
  g.moveTo(x + 0.13 * u, footY - 0.46 * u);
  g.lineTo(x + 0.17 * u, footY);
  g.stroke();
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const growP = smooth(clamp01((t - GROW_START) / GROW_T));
  const ringP = smooth(clamp01((t - RINGS_AT) / RING_T));
  const out = 1 - smooth(clamp01((t - 5.6) / 0.7)); // the ghost fades before the restart
  const h = (SPECTRE_MIN + (SPECTRE_MAX - SPECTRE_MIN) * growP) * H;
  const sx = W * (SPECTRE_X + 0.012 * growP);
  const footY = H * FOG_LINE;
  const headX = sx + 0.005 * h;
  const headY = footY - 0.88 * h;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);

  // Drifting fog layers; the anti-solar glow sits between them, lighting the mist from behind.
  drawWrapped(fogA, (t * 20) % fogW, H * 0.4, 0.7 * (0.75 + 0.25 * growP) * out);
  drawWrapped(fogB, (t * 42) % fogW, H * 0.52, 0.5 * out);
  ctx.globalCompositeOperation = 'screen';
  blit(glow, headX, headY + h * 0.1, H * 1.1, H * 1.1, (0.5 + 0.2 * growP) * out);
  if (ringP > 0.001) {
    const rs = ((RING_R * H * (0.55 + 0.45 * ringP)) / 0.85);
    // Coloured rings are multiplied into the near-white fog (a light band screened onto it leaves
    // no colour); the same sprite screened above it keeps the white aureole.
    ctx.globalCompositeOperation = 'multiply';
    blit(glory, headX, headY, rs * 2, rs * 2, ringP * 0.95 * out);
    ctx.globalCompositeOperation = 'screen';
    blit(glory, headX, headY, rs * 2, rs * 2, ringP * 0.95 * out);
  }
  ctx.globalCompositeOperation = 'source-over';

  // The spectre: light rim first, then the dark body, standing on the fog line.
  const bodyA = (0.52 + 0.38 * growP) * out;
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(96, 110, 136, ${0.3 * bodyA})`;
  ctx.beginPath();
  ctx.ellipse(sx, footY + 6, h * 0.3, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  figure(ctx, sx - 2, footY, h + 5, `rgba(255, 248, 236, ${0.5 * bodyA})`);
  figure(ctx, sx, footY, h, `rgba(28, 42, 72, ${bodyA})`);

  // Foreground ledge and the climber himself, backlit.
  ctx.fillStyle = '#16222f';
  ctx.fillRect(0, H * 0.965, W, H * 0.035);
  ctx.beginPath();
  ctx.ellipse(W * 0.42, H * 0.99, W * 0.085, H * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  const ch = CLIMBER_H * H;
  const cx = W * 0.42;
  const cyF = H * 0.975;
  figure(ctx, cx - 2, cyF, ch + 4, 'rgba(255, 240, 222, 0.5)');
  figure(ctx, cx, cyF, ch, '#131e2b');

  // Readouts are derived from the same values the drawing uses.
  const txt = `SPECTRE ×${(h / (SPECTRE_MIN * H)).toFixed(1)} · GLORY ${Math.round(ringP * 100)}%`;
  if (txt !== lastChip) {
    lastChip = txt;
    chipEl.textContent = txt;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
