/**
 * VHS tracking playback. The photograph is drawn to a canvas in horizontal slices whose
 * offsets follow two tracking bands rolling down the frame; slices inside a band also get
 * a red/cyan chroma bleed, and the whole picture jitters in short deterministic bursts.
 * The ▶ PLAY overlay blinks and the timecode ticks, all as pure functions of the clock so
 * the loop never settles and never keeps state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const W = 960;
const H = 600;
const SLICE_HEIGHT = 25; // px of picture per drawn slice
const BAND_SPEED_A = 95; // px/s the main tracking band rolls down
const BAND_SPEED_B = 55;
const BAND_SIGMA = 24; // px; width of a band's displacement field
const SHEAR = 12; // px of slice shear inside a band
const CHROMA_SHIFT = 4; // px of red/cyan bleed inside a band
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const playEl = document.querySelector('[data-play]');
const timecodeEl = document.querySelector('[data-timecode]');

const fract = (value) => value - Math.floor(value);
const hash = (value) => fract(Math.sin(value * 127.1) * 43758.5453);

// Cover-crop the source photograph once into three plates: full colour, red-only and
// cyan-only, so per-frame chroma bleed is three cheap drawImage calls.
const source = new Image();
source.src = '/assets/depth-color.jpg';

const plates = { color: null, red: null, cyan: null };
source.addEventListener('load', () => {
  const scale = Math.max(W / source.naturalWidth, H / source.naturalHeight);
  const dw = source.naturalWidth * scale;
  const dh = source.naturalHeight * scale;
  const ox = (W - dw) / 2;
  const oy = (H - dh) / 2;
  for (const key of ['color', 'red', 'cyan']) {
    const plate = document.createElement('canvas');
    plate.width = W;
    plate.height = H;
    const pctx = plate.getContext('2d');
    pctx.drawImage(source, ox, oy, dw, dh);
    if (key !== 'color') {
      pctx.globalCompositeOperation = 'multiply';
      pctx.fillStyle = key === 'red' ? '#ff0000' : '#00ffff';
      pctx.fillRect(0, 0, W, H);
    }
    plates[key] = plate;
  }
});

// One soft white band sprite, drawn once and blitted every frame.
const bandSprite = document.createElement('canvas');
bandSprite.width = 64;
bandSprite.height = 48;
{
  const bctx = bandSprite.getContext('2d');
  const gradient = bctx.createLinearGradient(0, 0, 0, 48);
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.5)');
  gradient.addColorStop(0.62, 'rgba(255,255,255,0.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = gradient;
  bctx.fillRect(0, 0, 64, 48);
}

// Grain strip for the band's snow.
const grain = document.createElement('canvas');
grain.width = 256;
grain.height = 64;
{
  const gctx = grain.getContext('2d');
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const value = Math.floor(hash(x * 3.7 + y * 9.1) * 255);
      gctx.fillStyle = `rgb(${value},${value},${value})`;
      gctx.fillRect(x, y, 2, 2);
    }
  }
}

function draw(now) {
  const t = now / 1000;
  const ready = plates.color;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  if (!ready) {
    requestAnimationFrame(draw);
    return;
  }

  // Burst strength: short deterministic glitches a few times a minute.
  const burst = Math.max(0, Math.sin(t * 2.1)) ** 10;
  const shear = SHEAR * (1 + 1.6 * burst);
  const bandA = (t * BAND_SPEED_A) % (H + 160) - 80;
  const bandB = (t * BAND_SPEED_B + H * 0.5) % (H + 160) - 80;
  const grainRow = Math.floor(fract(t * 3.7) * 64);

  const slices = Math.ceil(H / SLICE_HEIGHT);
  for (let index = 0; index < slices; index++) {
    const y = index * SLICE_HEIGHT;
    const centre = y + SLICE_HEIGHT / 2;
    const nearA = Math.exp(-((centre - bandA) ** 2) / (2 * BAND_SIGMA ** 2));
    const nearB = Math.exp(-((centre - bandB) ** 2) / (2 * (BAND_SIGMA * 0.7) ** 2));
    const near = Math.max(nearA, nearB);
    const micro = (hash(index * 7.3 + Math.floor(t * 9)) - 0.5) * (1.4 + 5 * burst);
    const dx = near * near * shear * (1 + 0.35 * Math.sin(t * 30 + index)) + micro * (0.3 + near);

    ctx.drawImage(plates.color, 0, y, W, SLICE_HEIGHT, dx, y, W, SLICE_HEIGHT);

    if (near > 0.3) {
      const strength = near * 0.55;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = strength;
      ctx.drawImage(plates.red, 0, y, W, SLICE_HEIGHT, dx + CHROMA_SHIFT + 3 * near, y, W, SLICE_HEIGHT);
      ctx.drawImage(plates.cyan, 0, y, W, SLICE_HEIGHT, dx - CHROMA_SHIFT - 3 * near, y, W, SLICE_HEIGHT);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  // The visible bands: a soft bright strip with grain snow on top.
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.5 + 0.25 * burst;
  ctx.drawImage(bandSprite, 0, 0, 64, 48, 0, bandA - 24, W, 48);
  ctx.globalAlpha = 0.3;
  ctx.drawImage(bandSprite, 0, 0, 64, 48, 0, bandB - 24, W, 36);
  ctx.globalAlpha = 0.34;
  ctx.drawImage(grain, 0, grainRow, 256, 10, shear * 0.4, bandA - 6, W, 12);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // On-screen display: blinking PLAY with a little jitter, ticking timecode.
  const blink = t % 1.15 < 0.78;
  playEl.style.opacity = blink ? '1' : '0.12';
  const nudge = fract(t * 1.9) < 0.14 ? 2 : 0;
  playEl.style.transform = `translate(${nudge}px, ${nudge ? -1 : 0}px)`;
  const total = Math.floor(t);
  const hh = Math.floor(total / 3600);
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  timecodeEl.textContent = `${hh}:${mm}:${ss}`;

  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
