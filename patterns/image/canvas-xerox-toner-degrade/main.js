/**
 * Xerox toner degrade. The photo is thresholded to toner-and-paper at low resolution every
 * frame; a breathing speckle field never stops, and on a fixed cycle a burst drops the
 * threshold, kicks the ink layer out of registration against its ghost copy, sprays stray
 * toner and sweeps the scan lamp across the glass. Everything is a pure function of the
 * clock, so the degradation loops and bursts forever without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOW_W = 320; // width of the thresholded bitmap
const PERIOD = 1.25; // seconds between degrade bursts
const BURST_FRAC = 0.96; // share of the cycle the burst occupies
const THRESHOLD = 0.6; // luminance below which a pixel prints ink
const BURST_THICKEN = 0.1; // how much the burst lowers the threshold
const NOISE = 0.05; // base speckle amplitude
const JITTER = 2.4; // low-res px of misregistration at burst peak
const SPECK_BASE = 26; // idle stray-toner dots per frame
const SPECK_BURST = 240; // extra stray-toner dots at burst peak
const INK = [30, 28, 26];
const PAPER = [246, 242, 232];
// ---------------------------------------------------------------------------------------------

const glass = document.querySelector('[data-glass]');
const canvas = document.querySelector('[data-canvas]');
const lamp = document.querySelector('[data-lamp]');
const tonerEl = document.querySelector('[data-toner]');
const copiesEl = document.querySelector('[data-copies]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LOW_H = Math.round((LOW_W * 2) / 3); // 3:2 source
const low = document.createElement('canvas');
low.width = LOW_W;
low.height = LOW_H;
const lctx = low.getContext('2d');

const N = LOW_W * LOW_H;
const frameImage = lctx.createImageData(LOW_W, LOW_H);
const noise = new Float32Array(512);
for (let i = 0; i < 512; i++) noise[i] = Math.random();

let gray = null;
let cw = 2;
let ch = 2;
let scale = 1;

function resize() {
  cw = Math.max(2, Math.round(glass.clientWidth * DPR));
  ch = Math.max(2, Math.round(glass.clientHeight * DPR));
  canvas.width = cw;
  canvas.height = ch;
  scale = cw / LOW_W;
}
new ResizeObserver(resize).observe(glass);
resize();

const image = new Image();
image.onload = () => {
  lctx.drawImage(image, 0, 0, LOW_W, LOW_H);
  const src = lctx.getImageData(0, 0, LOW_W, LOW_H).data;
  gray = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    gray[i] = (0.2126 * src[i * 4] + 0.7152 * src[i * 4 + 1] + 0.0722 * src[i * 4 + 2]) / 255;
  }
  render(0);
  requestAnimationFrame(tick);
};
image.src = '/assets/depth-color.jpg';

let copies = 42;
let lastCycle = 0;

function render(t) {
  const cycle = (t % PERIOD) / PERIOD;
  // Plateau envelope: quick rise, full-strength middle, quick fall, so every
  // moment of the cycle sits inside a readable burst except a brief clean print.
  const ph = cycle < BURST_FRAC ? cycle / BURST_FRAC : 1;
  const burst =
    ph >= 1
      ? 0
      : Math.sin(Math.PI / 2 * Math.min(ph / 0.12, (1 - ph) / 0.12, 1)) ** 2;
  const breath = 0.5 + 0.5 * Math.sin(t * 0.55);
  const fi = Math.floor(t * 24);

  // The thresholded print: every pixel is toner or paper.
  const th = THRESHOLD - BURST_THICKEN * burst;
  const amp = NOISE * (0.6 + 0.5 * breath + 1.4 * burst);
  const data = frameImage.data;
  for (let i = 0; i < N; i++) {
    const n = noise[(i * 7 + fi * 13) & 511];
    const v = gray[i] + (n - 0.5) * 2 * amp;
    const o = i * 4;
    if (v < th) {
      data[o] = INK[0];
      data[o + 1] = INK[1];
      data[o + 2] = INK[2];
    } else {
      data[o] = PAPER[0];
      data[o + 1] = PAPER[1];
      data[o + 2] = PAPER[2];
    }
    data[o + 3] = 255;
  }
  lctx.putImageData(frameImage, 0, 0);

  // Stray toner: specks that breathe, and swarm during a burst.
  const dots = Math.round(SPECK_BASE + SPECK_BURST * burst + 70 * breath);
  lctx.fillStyle = 'rgb(30, 28, 26)';
  for (let d = 0; d < dots; d++) {
    const n1 = noise[(d * 31 + fi * 57) & 511];
    const n2 = noise[(d * 17 + fi * 91 + 128) & 511];
    lctx.globalAlpha = 0.4 + 0.6 * noise[(d + fi) & 511];
    lctx.fillRect(n1 * LOW_W, n2 * LOW_H, n1 > 0.8 ? 2 : 1, 1);
  }
  lctx.globalAlpha = 1;

  // Scan streaks flash through during a burst.
  if (burst > 0.2) {
    lctx.fillStyle = 'rgba(246, 242, 232, 0.55)';
    const s1 = noise[(fi * 5) & 511];
    const s2 = noise[(fi * 5 + 64) & 511];
    lctx.fillRect(s1 * LOW_W * 0.6, s2 * LOW_H, LOW_W * 0.34, 1.6);
    lctx.fillRect(s2 * LOW_W * 0.5, s1 * LOW_H, LOW_W * 0.4, 1.2);
  }

  // Misregistration: a ghost copy drifts against the ink layer at burst peak.
  const jx = (Math.sin(t * 31.7) + Math.sin(t * 17.3) * 0.6) * JITTER * burst;
  const jy = (Math.cos(t * 27.1) + Math.sin(t * 13.7) * 0.5) * JITTER * 0.7 * burst;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgb(246, 242, 232)';
  ctx.fillRect(0, 0, cw, ch);
  if (burst > 0.02) {
    ctx.globalAlpha = 0.34;
    ctx.drawImage(low, -jx * scale * 1.7, -jy * scale * 1.7, LOW_W * scale, LOW_H * scale);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(low, jx * scale, jy * scale, LOW_W * scale, LOW_H * scale);

  // Lamp sweep and the copier readouts.
  const sweep = cycle < BURST_FRAC ? cycle / BURST_FRAC : 0;
  lamp.style.opacity = (burst * 0.85).toFixed(2);
  lamp.style.transform = 'translateX(' + (sweep * 515).toFixed(1) + '%)';
  tonerEl.textContent = String(62 - Math.round(breath * 3 + burst * 5));
  if (cycle < lastCycle) copies++;
  copiesEl.textContent = String(copies).padStart(4, '0');
  lastCycle = cycle;
}

function tick(now) {
  render(now / 1000);
  requestAnimationFrame(tick);
}
