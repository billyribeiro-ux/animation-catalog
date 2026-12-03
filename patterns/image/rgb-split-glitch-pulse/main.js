/**
 * RGB split glitch pulse: pre-separates an editorial plate into red, green, and blue
 * offscreen channel canvases and composites horizontal slice offsets in rhythmic pulses
 * before snapping cleanly back into registration.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-06.jpg';
const CYCLE_SECONDS = 3.2; // full rhythm period before repeating
const MAX_OFFSET = 34; // maximum horizontal RGB channel displacement in px
const SLICE_COUNT = 12; // horizontal slice bands across the plate
const BUFFER_WIDTH = 720; // internal processing width for crisp software rendering
const WARMUP_OFFSET = 0.35; // initial clock phase so the opening capture is crisp or entering a pulse
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const offsetEl = document.querySelector('[data-offset]');
const slicesEl = document.querySelector('[data-slices]');
const clockEl = document.querySelector('[data-clock]');
const dotEl = document.querySelector('[data-dot]');

const BUFFER_HEIGHT = Math.round(BUFFER_WIDTH * (10 / 16));
canvas.width = BUFFER_WIDTH;
canvas.height = BUFFER_HEIGHT;

const channels = { base: null, r: null, g: null, b: null };
let ready = false;
const startWall = performance.now();

function buildChannelCanvases(img) {
  const base = document.createElement('canvas');
  base.width = BUFFER_WIDTH;
  base.height = BUFFER_HEIGHT;
  const bctx = base.getContext('2d');
  bctx.drawImage(img, 0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);
  const src = bctx.getImageData(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);
  const data = src.data;

  const makeChannel = (maskR, maskG, maskB) => {
    const c = document.createElement('canvas');
    c.width = BUFFER_WIDTH;
    c.height = BUFFER_HEIGHT;
    const cctx = c.getContext('2d');
    const out = cctx.createImageData(BUFFER_WIDTH, BUFFER_HEIGHT);
    const dst = out.data;
    for (let i = 0; i < data.length; i += 4) {
      dst[i] = maskR ? data[i] : 0;
      dst[i + 1] = maskG ? data[i + 1] : 0;
      dst[i + 2] = maskB ? data[i + 2] : 0;
      dst[i + 3] = 255;
    }
    cctx.putImageData(out, 0, 0);
    return c;
  };

  channels.base = base;
  channels.r = makeChannel(1, 0, 0);
  channels.g = makeChannel(0, 1, 0);
  channels.b = makeChannel(0, 0, 1);
  ready = true;
}

// Deterministic pseudo-random helper so slices feel sharp and editorial without flickering wildly
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Pulse envelope: calm crisp lock, then a main glitch burst, crisp snap-back, and a secondary shear
function pulseEnvelope(phase) {
  // Primary pulse window: 0.16..0.54 (approx 1.2s long)
  if (phase >= 0.16 && phase <= 0.54) {
    const u = (phase - 0.16) / 0.38;
    return Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.sin(u * Math.PI * 5));
  }
  // Secondary pulse window: 0.68..0.92 (approx 0.77s long)
  if (phase >= 0.68 && phase <= 0.92) {
    const u = (phase - 0.68) / 0.24;
    return Math.sin(u * Math.PI) * 0.85;
  }
  return 0;
}

function render(nowSeconds) {
  if (!ready) return;
  const elapsed = nowSeconds + WARMUP_OFFSET;
  const phase = (elapsed % CYCLE_SECONDS) / CYCLE_SECONDS;
  const intensity = Math.max(0, pulseEnvelope(phase));
  const stepTick = Math.floor(elapsed * 9);

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);

  let peakShift = 0;
  let activeSlices = 0;

  if (intensity < 0.04) {
    ctx.drawImage(channels.base, 0, 0);
  } else {
    const sliceH = BUFFER_HEIGHT / SLICE_COUNT;
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < SLICE_COUNT; i++) {
      const y = Math.round(i * sliceH);
      const h = i === SLICE_COUNT - 1 ? BUFFER_HEIGHT - y : Math.ceil(sliceH);
      const r1 = hash(i * 13.7 + stepTick * 1.9);
      const r2 = hash(i * 29.3 + stepTick * 3.1);
      const dir = r2 > 0.5 ? 1 : -1;
      const bandActive = r1 > 0.28;

      let shiftR = 0;
      let shiftB = 0;
      let shiftG = 0;

      if (bandActive) {
        activeSlices++;
        const amp = (0.35 + 0.65 * r1) * intensity * MAX_OFFSET;
        shiftR = Math.round(dir * amp);
        shiftB = Math.round(-dir * amp * 0.92);
        shiftG = Math.round(dir * amp * 0.14);
        peakShift = Math.max(peakShift, Math.abs(shiftR));
      } else {
        // Subtle baseline chromatic tension even on quieter bands during a pulse
        shiftR = Math.round(intensity * 3.5);
        shiftB = Math.round(-intensity * 3.5);
      }

      ctx.drawImage(channels.r, 0, y, BUFFER_WIDTH, h, shiftR, y, BUFFER_WIDTH, h);
      ctx.drawImage(channels.g, 0, y, BUFFER_WIDTH, h, shiftG, y, BUFFER_WIDTH, h);
      ctx.drawImage(channels.b, 0, y, BUFFER_WIDTH, h, shiftB, y, BUFFER_WIDTH, h);
    }

    // Fine scanline hairlines over glitched bands
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.08 * intensity).toFixed(3)})`;
    for (let i = 0; i < 4; i++) {
      const lineY = Math.floor(hash(stepTick * 7.3 + i * 19.1) * BUFFER_HEIGHT);
      ctx.fillRect(0, lineY, BUFFER_WIDTH, 1);
    }
  }

  // Subtle moving tracking bar at top edge so the frame clock is always legible
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = intensity > 0.05 ? '#ff3b5c' : '#56e8ff';
  ctx.fillRect(0, 0, Math.round(BUFFER_WIDTH * phase), 2);

  stateEl.textContent = intensity > 0.05 ? 'RGB SHEAR' : 'SYNC LOCK';
  offsetEl.textContent = `${peakShift.toFixed(1).padStart(4, '0')} PX`;
  slicesEl.textContent = String(activeSlices).padStart(2, '0');
  const sec = elapsed % 60;
  clockEl.textContent = `00:${String(Math.floor(sec)).padStart(2, '0')}.${Math.floor((sec % 1) * 10)}`;
  dotEl.style.background = intensity > 0.05 ? '#ff3b5c' : '#56e8ff';
}

const img = new Image();
img.onload = () => {
  buildChannelCanvases(img);
  render((performance.now() - startWall) / 1000);
};
img.src = IMAGE_SRC;

function frame(now) {
  render((now - startWall) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
