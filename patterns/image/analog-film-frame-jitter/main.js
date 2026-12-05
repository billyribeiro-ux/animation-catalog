/**
 * Analog film frame jitter: renders a darkroom-bordered photograph on 2D canvas with 18fps
 * stepped film grain, organic projector gate weave, subtle exposure flicker, warm light leak,
 * and drifting dust motes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FILM_FPS = 18; // stepped shutter cadence for grain and gate jitter
const WEAVE_PX = 6.5; // maximum horizontal/vertical gate weave excursion in pixels
const ROTATE_DEG = 0.85; // subtle frame rotation jitter in degrees
const GRAIN_ALPHA = 0.34; // opacity of the shifting organic noise layer
const DUST_COUNT = 36; // warm drifting emulsion dust motes and micro-hairs
const FLICKER_AMP = 0.06; // subtle tungsten projector exposure breath
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-window]');
const canvas = document.querySelector('[data-canvas]');
const frameReadout = document.querySelector('[data-frame]');
const weaveReadout = document.querySelector('[data-weave]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let photoReady = false;
let noiseReady = false;

const photo = new Image();
photo.src = '/assets/abstract-05.jpg';
photo.onload = () => {
  photoReady = true;
  render(performance.now() / 1000);
};

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
noiseImg.onload = () => {
  noiseReady = true;
  render(performance.now() / 1000);
};

// Deterministic pseudo-random helper for frame-stepped jitter and dust motes.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const motes = Array.from({ length: DUST_COUNT }, (_, i) => ({
  x: hash(i * 3.1 + 1),
  y: hash(i * 5.7 + 2),
  vx: (hash(i * 7.3 + 4) - 0.5) * 0.032,
  vy: -0.014 - hash(i * 11.1 + 9) * 0.028,
  r: 0.7 + hash(i * 13.7 + 3) * 2.1,
  warm: hash(i * 17.3 + 6) > 0.35,
  hair: i % 7 === 0,
  angle: hash(i * 19.9) * Math.PI * 2,
  phase: hash(i * 23.1) * Math.PI * 2,
}));

function resize() {
  width = Math.max(1, container.clientWidth);
  height = Math.max(1, container.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render(performance.now() / 1000);
}

function drawCover(img, pad) {
  const w = width + pad * 2;
  const h = height + pad * 2;
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  if (boxAspect > imgAspect) {
    dh = w / imgAspect;
  } else {
    dw = h * imgAspect;
  }
  ctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
}

// Perforated film edges: crisp sprocket holes riding the same gate weave, jumping forward
// a few pixels on every shutter step so the weave has hard edges it can visibly move.
function drawFilmEdges(step) {
  const pitch = 17;
  const advance = (step * 3.4) % pitch;
  ctx.fillStyle = 'rgba(7, 5, 4, 0.88)';
  ctx.fillRect(-width / 2, -height / 2, width, 24);
  ctx.fillRect(-width / 2, height / 2 - 24, width, 24);
  ctx.fillStyle = 'rgba(238, 225, 200, 0.9)';
  for (let x = -width / 2 - advance; x < width / 2; x += pitch) {
    ctx.fillRect(x, -height / 2 + 7, 9, 10);
    ctx.fillRect(x, height / 2 - 17, 9, 10);
  }
}

function render(now) {
  const step = Math.floor(now * FILM_FPS);
  const slowX = Math.sin(now * 1.9) * WEAVE_PX * 0.55;
  const slowY = Math.cos(now * 2.4 + 0.7) * WEAVE_PX * 0.55;
  const jitterX = (hash(step * 1.13 + 0.4) - 0.5) * WEAVE_PX * 0.9;
  const jitterY = (hash(step * 2.71 + 1.9) - 0.5) * WEAVE_PX * 0.9;
  const dx = slowX + jitterX;
  const dy = slowY + jitterY;
  const rot = ((hash(step * 3.97) - 0.5) * 2 * ROTATE_DEG * Math.PI) / 180;
  const exposure = 1 + Math.sin(now * 5.2) * FLICKER_AMP + (hash(step * 5.3) - 0.5) * FLICKER_AMP;

  ctx.save();
  ctx.fillStyle = '#090807';
  ctx.fillRect(0, 0, width, height);

  // Photograph with gate weave transform.
  ctx.save();
  ctx.translate(width * 0.5 + dx, height * 0.5 + dy);
  ctx.rotate(rot);
  if (photoReady) {
    ctx.filter = `brightness(${exposure.toFixed(3)}) contrast(1.06) sepia(0.14)`;
    drawCover(photo, 14);
    ctx.filter = 'none';
  }
  drawFilmEdges(step);
  ctx.restore();

  // Warm tungsten edge light-leak drifting gently along the left sprocket margin.
  const leakShift = 0.5 + 0.35 * Math.sin(now * 1.1);
  const leak = ctx.createRadialGradient(
    width * (0.04 + 0.04 * Math.sin(now * 0.8)),
    height * leakShift,
    8,
    width * 0.08,
    height * leakShift,
    width * 0.42
  );
  leak.addColorStop(0, `rgba(246, 142, 62, ${(0.18 + 0.08 * Math.sin(now * 2.1)).toFixed(3)})`);
  leak.addColorStop(0.5, 'rgba(210, 96, 38, 0.05)');
  leak.addColorStop(1, 'rgba(210, 96, 38, 0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = leak;
  ctx.fillRect(0, 0, width, height);

  // Organic stepped film grain tiled from noise texture.
  if (noiseReady) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = GRAIN_ALPHA;
    const ox = -Math.floor(hash(step * 7.1) * 256);
    const oy = -Math.floor(hash(step * 9.3) * 256);
    const tile = 320;
    for (let y = oy; y < height; y += tile) {
      for (let x = ox; x < width; x += tile) {
        ctx.drawImage(noiseImg, x, y, tile, tile);
      }
    }
    ctx.restore();
  }

  // Subtle vertical emulsion micro-scratch flashing briefly per shutter cadence.
  const scratchX = hash(Math.floor(now * 3.2) * 11.7) * width;
  const scratchAlpha = 0.07 + 0.07 * Math.sin(now * 9.0);
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = `rgba(252, 224, 186, ${scratchAlpha.toFixed(3)})`;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(scratchX, 0);
  ctx.lineTo(scratchX + (hash(step * 4.3) - 0.5) * 4, height);
  ctx.stroke();

  // Warm drifting dust motes and tiny darkroom fibers.
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const px = (((m.x + now * m.vx) % 1) + 1) % 1 * width;
    const py = (((m.y + now * m.vy) % 1) + 1) % 1 * height;
    const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(now * 2.6 + m.phase));
    ctx.fillStyle = m.warm
      ? `rgba(255, 206, 146, ${(pulse * 0.72).toFixed(3)})`
      : `rgba(244, 238, 228, ${(pulse * 0.55).toFixed(3)})`;
    if (m.hair) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(m.angle + now * 0.25);
      ctx.strokeStyle = `rgba(255, 214, 168, ${(pulse * 0.65).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(0, -3.5, 7, 1.5);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hand-filed darkroom negative border with subtle rounded vignette.
  ctx.globalCompositeOperation = 'source-over';
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.54
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(5, 4, 3, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(4, 3, 2, 0.95)';
  ctx.lineWidth = 7;
  ctx.strokeRect(2, 2, width - 4, height - 4);
  ctx.restore();

  const frameNum = String((step % 960) + 1).padStart(3, '0');
  frameReadout.textContent = `FR ${frameNum} · ${FILM_FPS}FPS`;
  weaveReadout.textContent = `WEAVE ${dx >= 0 ? '+' : ''}${dx.toFixed(1)}px / ${dy >= 0 ? '+' : ''}${dy.toFixed(1)}px`;
}

resize();
new ResizeObserver(resize).observe(container);

function tick(ms) {
  render(ms / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
