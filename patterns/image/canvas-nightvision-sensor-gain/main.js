/**
 * Night vision sensor gain. A low-resolution luminance buffer of the photo is remapped
 * every frame through a phosphor-green LUT under a flickering gain, with per-pixel sensor
 * noise, dropout dashes, a cheap bloom pass and a vignette. The HUD gain readout ticks with
 * the same clock, so the whole scope is a pure function of time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOW_W = 300; // width of the sensor buffer
const FLICKER = 0.16; // amplitude of the fast gain flicker
const DRIFT = 0.1; // amplitude of the slow gain drift
const NOISE = 0.085; // sensor noise amplitude
const DASHES = 3; // dropout dashes on screen at once (max)
const BLOOM = 0.34; // strength of the phosphor bloom
// ---------------------------------------------------------------------------------------------

const scope = document.querySelector('[data-scope]');
const canvas = document.querySelector('[data-canvas]');
const gainEl = document.querySelector('[data-gain]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LOW_H = Math.round((LOW_W * 10) / 16); // 16:10 scope
const low = document.createElement('canvas');
low.width = LOW_W;
low.height = LOW_H;
const lctx = low.getContext('2d');

const N = LOW_W * LOW_H;
const frameImage = lctx.createImageData(LOW_W, LOW_H);
const noise = new Float32Array(512);
for (let i = 0; i < 512; i++) noise[i] = Math.random();

// Phosphor palette: near-black through deep green to blown white-green.
const LUT = new Uint8Array(256 * 3);
const STOPS = [
  [0.0, 2, 10, 5],
  [0.22, 14, 62, 26],
  [0.5, 58, 186, 82],
  [0.78, 148, 240, 158],
  [1.0, 226, 255, 232],
];
for (let i = 0; i < 256; i++) {
  const x = i / 255;
  let s = 0;
  while (s < STOPS.length - 2 && x > STOPS[s + 1][0]) s++;
  const a = STOPS[s];
  const b = STOPS[s + 1];
  const k = (x - a[0]) / (b[0] - a[0]);
  LUT[i * 3] = Math.round(a[1] + (b[1] - a[1]) * k);
  LUT[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * k);
  LUT[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * k);
}

let gray = null;
let cw = 2;
let ch = 2;
let vignette = null;
const bloom = document.createElement('canvas');
const bctx = bloom.getContext('2d');

function resize() {
  cw = Math.max(2, Math.round(scope.clientWidth * DPR));
  ch = Math.max(2, Math.round(scope.clientHeight * DPR));
  canvas.width = cw;
  canvas.height = ch;
  bloom.width = Math.max(2, Math.round(cw / 3));
  bloom.height = Math.max(2, Math.round(ch / 3));
  vignette = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.32, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.62);
  vignette.addColorStop(0, 'rgba(1, 4, 2, 0)');
  vignette.addColorStop(1, 'rgba(1, 4, 2, 0.78)');
}
new ResizeObserver(resize).observe(scope);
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

function render(t) {
  const drift = DRIFT * Math.sin(t * 0.9);
  const flick = FLICKER * Math.sin(t * 5.3) * Math.sin(t * 1.7);
  const gain = 1.05 + drift + flick;
  const amp = NOISE * (1 + 0.6 * Math.abs(Math.sin(t * 0.5)));
  const fi = Math.floor(t * 30);

  // Sensor readout: luminance under gain, plus per-pixel noise through the LUT.
  const data = frameImage.data;
  for (let i = 0; i < N; i++) {
    const n = noise[(i + fi * 11) & 511];
    const v = gray[i] * gain + (n - 0.5) * 2 * amp;
    const idx = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0;
    const o = i * 4;
    data[o] = LUT[idx * 3];
    data[o + 1] = LUT[idx * 3 + 1];
    data[o + 2] = LUT[idx * 3 + 2];
    data[o + 3] = 255;
  }
  lctx.putImageData(frameImage, 0, 0);

  // Dropout dashes where the sensor clips.
  const dashes = 1 + Math.round(noise[(fi * 3) & 511] * (DASHES - 1));
  lctx.fillStyle = 'rgba(230, 255, 235, 0.85)';
  for (let d = 0; d < dashes; d++) {
    const n1 = noise[(d * 29 + fi * 7) & 511];
    const n2 = noise[(d * 41 + fi * 19 + 200) & 511];
    lctx.fillRect(n1 * LOW_W * 0.9, n2 * LOW_H, 4 + n2 * 18, 1);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(low, 0, 0, cw, ch);

  // Phosphor bloom: a small blurred copy composited back lighter.
  bctx.clearRect(0, 0, bloom.width, bloom.height);
  bctx.filter = 'blur(2px)';
  bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height);
  bctx.filter = 'none';
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = BLOOM;
  ctx.drawImage(bloom, 0, 0, cw, ch);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, cw, ch);

  gainEl.textContent = String(Math.round(28 + drift * 40 + flick * 60));
}

function tick(now) {
  render(now / 1000);
  requestAnimationFrame(tick);
}
