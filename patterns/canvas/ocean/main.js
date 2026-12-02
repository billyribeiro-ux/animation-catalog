/**
 * Layered ocean waves. Six bands of water are filled from the horizon toward the viewer. Each
 * is one path whose top edge is the sum of two travelling sines with its own wavelength and
 * speed, so the crests slide across one another in parallax. Foam lines and flecks ride the
 * crests of the near bands, and sun glitter twinkles on the water under the sun.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = [ // base as a share of the height, amplitude in px at 720, wavelength in px, drift in px/s, colours
  { base: 0.56, amp: 3, length: 520, drift: 22, top: '#3f4483', bottom: '#353a72' },
  { base: 0.62, amp: 5, length: 430, drift: -30, top: '#374f8f', bottom: '#2e427e' },
  { base: 0.69, amp: 8, length: 360, drift: 38, top: '#30659a', bottom: '#28538a' },
  { base: 0.77, amp: 12, length: 300, drift: -46, top: '#2a7ba3', bottom: '#22678f' },
  { base: 0.86, amp: 17, length: 250, drift: 58, top: '#2498a6', bottom: '#1d8492' },
  { base: 0.97, amp: 24, length: 210, drift: -70, top: '#1fb0a9', bottom: '#17948f' },
];
const FOAM_FROM = 3; // first layer that carries a foam line
const FLECKS = 46; // foam flecks on each foaming layer
const GLITTER = 150; // sun glints on the water
const SUN = { x: 0.63, y: 0.5, radius: 46 }; // sun as shares of the frame, radius in px at 720
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const hash = (n) => {
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const glow = document.createElement('canvas');
glow.width = glow.height = 256;
{
  const paint = glow.getContext('2d');
  const halo = paint.createRadialGradient(128, 128, 0, 128, 128, 128);
  halo.addColorStop(0, 'rgba(255, 226, 176, 0.6)');
  halo.addColorStop(0.4, 'rgba(255, 170, 120, 0.22)');
  halo.addColorStop(1, 'rgba(255, 140, 110, 0)');
  paint.fillStyle = halo;
  paint.fillRect(0, 0, 256, 256);
}

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let sunX = 0;
let sunY = 0;
let sunR = 0;
let gradients = [];
const STEP = 6;
let COUNT = 0;
let STRIDE = 0;
let samples = new Float32Array(0);

function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  unit = H / 720;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  sunX = SUN.x * W;
  sunY = SUN.y * H;
  sunR = SUN.radius * unit;
  gradients = LAYERS.map((layer) => {
    const fill = ctx.createLinearGradient(0, layer.base * H - layer.amp * unit, 0, H);
    fill.addColorStop(0, layer.top);
    fill.addColorStop(1, layer.bottom);
    return fill;
  });
  COUNT = Math.ceil(W / STEP) + 2;
  STRIDE = COUNT;
  samples = new Float32Array(COUNT * LAYERS.length);
}

// The top edge of a band: two travelling sines and a long swell.
function waveY(layer, x, time) {
  const k = (Math.PI * 2) / layer.length;
  return layer.base * H + layer.amp * unit * (Math.sin((x + time * layer.drift) * k) * 0.7 + Math.sin((x - time * layer.drift * 0.55) * k * 2.3 + 1.3) * 0.3) + 1.5 * unit * Math.sin(x * 0.011 + time * 0.6);
}

const FOAM_ALPHA = [0.3, 0.42, 0.56];
function frameTick(now) {
  const time = now / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);

  ctx.drawImage(glow, sunX - sunR * 4, sunY - sunR * 4, sunR * 8, sunR * 8);
  ctx.fillStyle = '#fff3d4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  LAYERS.forEach((layer, index) => {
    const row = index * STRIDE;
    for (let i = 0; i < COUNT; i++) samples[row + i] = waveY(layer, i * STEP, time);
    ctx.beginPath();
    ctx.moveTo(0, H + 2);
    for (let i = 0; i < COUNT; i++) ctx.lineTo(i * STEP, samples[row + i]);
    ctx.lineTo(W, H + 2);
    ctx.closePath();
    ctx.fillStyle = gradients[index];
    ctx.fill();
  });

  // Foam: a bright line on the crest of each near band.
  ctx.lineJoin = 'round';
  for (let index = FOAM_FROM; index < LAYERS.length; index++) {
    const row = index * STRIDE;
    ctx.beginPath();
    ctx.moveTo(0, samples[row]);
    for (let i = 1; i < COUNT; i++) ctx.lineTo(i * STEP, samples[row + i]);
    ctx.strokeStyle = '#f4fbfa';
    ctx.globalAlpha = FOAM_ALPHA[index - FOAM_FROM];
    ctx.lineWidth = (1.2 + (index - FOAM_FROM) * 0.8) * unit;
    ctx.stroke();
  }

  // Flecks and glints are batched into four alpha buckets, so all of them cost four fills.
  ctx.fillStyle = '#ffffff';
  const span = W + 60;
  for (let bucket = 0; bucket < 4; bucket++) {
    ctx.globalAlpha = 0.12 + bucket * 0.24;
    ctx.beginPath();
    for (let index = FOAM_FROM; index < LAYERS.length; index++) {
      const layer = LAYERS[index];
      for (let k = 0; k < FLECKS; k++) {
        const alpha = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.4 + k * 1.7 + index));
        if (Math.min(3, (alpha * 5) | 0) !== bucket) continue;
        const x = ((((k * 211.7 + time * layer.drift * 1.4 + index * 97) % span) + span) % span) - 30;
        const fleck = hash(k + index * 50);
        ctx.moveTo(x + (4 + fleck * 9) * unit, waveY(layer, x, time) + 2);
        ctx.ellipse(x, waveY(layer, x, time) + 2 + fleck * 5, (4 + fleck * 9) * unit, 1.5 * unit, 0, 0, Math.PI * 2);
      }
    }
    const horizon = LAYERS[0].base * H;
    for (let k = 0; k < GLITTER; k++) {
      const depth = hash(k * 4);
      const y = horizon + 4 + depth * depth * (H - horizon) * 0.8;
      const alpha = Math.max(0, Math.sin(time * (1.6 + hash(k * 4 + 3) * 2.4) + hash(k * 4 + 2) * 6.28)) ** 3 * 0.9 * (1 - depth * 0.5);
      if (alpha < 0.03 || Math.min(3, (alpha * 4.4) | 0) !== bucket) continue;
      const width = (4 + hash(k * 4 + 2) * 16) * unit * (0.5 + depth);
      ctx.rect(sunX + (hash(k * 4 + 1) - 0.5) * (26 + (y - horizon) * 1.1) - width / 2, y, width, 2 * unit);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frameTick);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frameTick);
