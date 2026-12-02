/**
 * Aurora on a low-resolution buffer. Two curtains hang from a meandering rim: for every column
 * the rim's height and a slowly drifting ray pattern are computed once, then each pixel takes
 * light from a precomputed falloff table by its distance above the rim. The rim is green, the
 * light turns teal and violet as it climbs. Stars twinkle into the same buffer, the finished
 * picture is mirrored for a reflection and CSS scales it up with smoothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER = 320; // buffer width in pixels; the height follows the frame
const FALLOFF = 34; // buffer pixels the light reaches above the rim
const CURTAINS = [ // rim height and wave as shares of the height, wave speeds in rad/s, brightness
  { height: 0.3, wave: [0.11, 0.07], speed: [0.45, 0.3], gain: 1 }, // the green front curtain
  { height: 0.2, wave: [0.09, 0.06], speed: [0.27, 0.2], gain: 0.7 }, // the violet one behind it
];
const STARS = 220; // stars twinkling in the sky
const WATER = 0.78; // share of the height where the fjord begins
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ridgeCanvas = document.querySelector('[data-ridge]');
const kp = document.querySelector('[data-kp]');
const ctx = canvas.getContext('2d');
const ridgeCtx = ridgeCanvas.getContext('2d');

const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y) => {
  const ix = Math.floor(x);
  const fx = x - ix;
  const u = fx * fx * (3 - 2 * fx);
  const a = hash(ix, y);
  const b = hash(ix + 1, y);
  return a + (b - a) * u;
};

// Falloff of the light above the rim, indexed by whole buffer pixels.
const falloff = Float32Array.from({ length: 256 }, (_, i) => (i === 255 ? 0 : Math.exp(-i / FALLOFF)));

let W = 0;
let H = 0;
let waterY = 0;
let image;
let out;
let skyRow;
let stars;
const rims = CURTAINS.map(() => new Float32Array(BUFFER));
const rays = CURTAINS.map(() => new Float32Array(BUFFER));

let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function layout() {
  W = BUFFER;
  H = Math.round(Math.min(420, Math.max(140, (BUFFER * hero.clientHeight) / hero.clientWidth)));
  waterY = Math.round(H * WATER);
  canvas.width = W;
  canvas.height = H;
  image = ctx.createImageData(W, H);
  out = new Uint32Array(image.data.buffer);

  // Sky colour by row: near-black at the zenith, a faint teal glow at the horizon, dark water.
  skyRow = new Uint32Array(H);
  for (let y = 0; y < H; y++) {
    const t = y / waterY;
    const glow = y < waterY ? Math.max(0, 1 - Math.abs(t - 0.82) * 5) * 12 : 0;
    const r = Math.round(3 + 7 * t + glow * 0.2);
    const g = Math.round(4 + 18 * t + glow * 1.4);
    const b = Math.round(12 + 36 * t + glow * 1.6);
    skyRow[y] = y >= waterY ? 0xff180d08 : (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  }
  stars = Float32Array.from({ length: STARS * 4 }, (_, i) => {
    const star = i >> 2;
    const column = i & 3;
    return column === 0 ? (random() * W) | 0 : column === 1 ? (random() * waterY * 0.9) | 0 : column === 2 ? 0.5 + random() * 2.5 : random() * 6.28;
  });
  paintRidge();
}

// Two crisp silhouettes at full resolution, drawn once per layout.
function paintRidge() {
  const width = ridgeCanvas.clientWidth;
  const height = ridgeCanvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  ridgeCanvas.width = Math.round(width * dpr);
  ridgeCanvas.height = Math.round(height * dpr);
  ridgeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ridgeCtx.clearRect(0, 0, width, height);
  const horizon = height * WATER;
  const range = (amp, colour, snow) => {
    ridgeCtx.fillStyle = colour;
    ridgeCtx.beginPath();
    ridgeCtx.moveTo(0, horizon + 2);
    for (let x = 0; x <= width; x += 3) {
      const peak = 0.55 * Math.abs(Math.sin(x * 0.011 + 0.7)) + 0.3 * Math.abs(Math.sin(x * 0.027 + 2.9)) + 0.15 * Math.sin(x * 0.071);
      ridgeCtx.lineTo(x, horizon + 2 - amp * (0.35 + peak));
    }
    ridgeCtx.lineTo(width, horizon + 2);
    ridgeCtx.closePath();
    ridgeCtx.fill();
    if (!snow) return;
    ridgeCtx.strokeStyle = 'rgba(190, 206, 240, 0.5)';
    ridgeCtx.lineWidth = 1;
    ridgeCtx.stroke();
  };
  range(height * 0.19, '#161d3a', true);
  range(height * 0.1, '#0a0f22', false);
}

let last = performance.now();
let clock = 0;
function frame(now) {
  const time = now / 1000;
  for (let x = 0; x < W; x++) {
    CURTAINS.forEach((curtain, c) => {
      const rim = rims[c];
      const ray = rays[c];
      rim[x] = H * (curtain.height + curtain.wave[0] * Math.sin(x * 0.021 + time * curtain.speed[0] + c * 2.1) + curtain.wave[1] * Math.sin(x * 0.047 - time * curtain.speed[1] + c * 4.1) + 0.04 * noise(x * 0.03 + c * 50, time * 0.2));
      const shaft = noise(x * 0.13 + c * 31, time * 0.35 * (c ? -1 : 1));
      ray[x] = shaft * shaft * (0.7 + 0.3 * Math.sin(x * 1.7 + time * 4.2 * (c + 1))) * curtain.gain;
    });
  }

  const [rim0, rim1] = rims;
  const [ray0, ray1] = rays;
  let at = 0;
  for (let x = 0; x < W; x++) {
    const b0 = rim0[x];
    const r0 = ray0[x];
    const b1 = rim1[x];
    const r1 = ray1[x];
    for (let y = 0; y < H; y++) {
      const sky = skyRow[y];
      let r = sky & 255;
      let g = (sky >>> 8) & 255;
      let b = (sky >>> 16) & 255;
      let d = b1 - y;
      if (d > -1.5) {
        const light = (d <= 0 ? 1 + d * 0.6 : falloff[d > 255 ? 255 : d | 0]) * r1;
        const climb = Math.min(1, d / 60);
        r += light * (150 - 60 * climb);
        g += light * (70 + 60 * climb);
        b += light * 255;
      }
      d = b0 - y;
      if (d > -1.5) {
        const light = (d <= 0 ? 1 + d * 0.6 : falloff[d > 255 ? 255 : d | 0]) * r0;
        const climb = Math.min(1, d / 70);
        r += light * (110 - 60 * climb);
        g += light * (255 - 60 * climb);
        b += light * (150 + 90 * climb);
      }
      out[at++] = (0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)) >>> 0;
    }
  }

  // Stars: a twinkle per star, written straight into the buffer.
  for (let star = 0; star < STARS; star++) {
    const base = star * 4;
    const shine = 120 + 135 * Math.sin(time * stars[base + 2] + stars[base + 3]);
    if (shine <= 0) continue;
    const pixelAt = (stars[base + 1] | 0) * W + (stars[base] | 0);
    const pixel = out[pixelAt];
    out[pixelAt] = (0xff000000 | (Math.min(255, (pixel >>> 16 & 255) + shine) << 16) | (Math.min(255, ((pixel >>> 8) & 255) + shine) << 8) | Math.min(255, (pixel & 255) + shine)) >>> 0;
  }
  ctx.putImageData(image, 0, 0);

  // The fjord: the sky mirrored about the waterline, dimmed and rippled.
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.translate(0, waterY * 2);
  ctx.scale(1, -1);
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
  ctx.fillStyle = 'rgba(4, 9, 20, 0.35)';
  ctx.fillRect(0, waterY, W, H - waterY);
  ctx.strokeStyle = 'rgba(140, 255, 190, 0.12)';
  for (let y = waterY + 3; y < H; y += 4) {
    ctx.beginPath();
    ctx.moveTo((y * 37) % W, y + 0.5);
    ctx.lineTo(((y * 37) % W) + 26 + ((y * 13) % 30), y + 0.5);
    ctx.stroke();
  }

  if ((clock += now - last) > 900) {
    clock = 0;
    kp.textContent = (5.6 + noise(5, time * 0.2) * 1.2).toFixed(1);
  }
  last = now;
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
