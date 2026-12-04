/**
 * ASCII mosaic lens. The page keeps its photographic self underneath; a static composite
 * (photo, scrim, and the actual headline text at their DOM positions) is rendered once to
 * a small offscreen canvas and cached as pixels. Each frame the lens circle is filled with
 * a dark backdrop and redrawn as a character grid sampled from that cache: luminance picks
 * the glyph, the sampled pixel colours it, and a slow flicker keeps the mosaic alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 10;         // ascii cell size, css px
const LENS_SCALE = 0.17; // lens radius as a share of min(viewport) side
const SAMPLE = 0.35;     // offscreen composite scale (keeps it under ~480px wide)
const FOLLOW = 11.0;     // exponential rate the lens chases the pointer (1/s)
const FLICKER = 9.0;     // glyph shimmer ticks per second
const RAMP = ' .·:;=+*#%@'; // glyph ramp, sparse to dense
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const photo = document.querySelector('[data-photo]');
const overlay = document.querySelector('[data-overlay]');
const ctx = overlay.getContext('2d');
const off = document.createElement('canvas');
const octx = off.getContext('2d', { willReadFrequently: true });

let W = 1;
let H = 1;
let DPR = 1;
let R = 100;
let cache = null;
let painted = false;

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function drawCover(c2d, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  c2d.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

// The composite mirrors the DOM: photo, scrim, then every [data-ascii] element drawn at
// its own measured box with its own computed font and colour.
function paintComposite() {
  const cw = Math.max(2, Math.round(W * SAMPLE));
  const ch = Math.max(2, Math.round(H * SAMPLE));
  off.width = cw;
  off.height = ch;
  octx.setTransform(SAMPLE, 0, 0, SAMPLE, 0, 0);
  octx.fillStyle = '#0c0d10';
  octx.fillRect(0, 0, W, H);
  if (photo.complete && photo.naturalWidth) drawCover(octx, photo, W, H);
  const scrim = octx.createLinearGradient(0, 0, W * 0.58, 0);
  scrim.addColorStop(0, 'rgba(12, 13, 16, 0.86)');
  scrim.addColorStop(1, 'rgba(12, 13, 16, 0.08)');
  octx.fillStyle = scrim;
  octx.fillRect(0, 0, W, H);
  for (const el of document.querySelectorAll('[data-ascii]')) {
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    octx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
    octx.fillStyle = cs.color;
    octx.textBaseline = 'middle';
    octx.fillText(el.textContent, rect.left, rect.top + rect.height / 2);
  }
  cache = octx.getImageData(0, 0, cw, ch);
  painted = true;
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  overlay.width = Math.round(W * DPR);
  overlay.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R = Math.max(70, Math.min(W, H) * LENS_SCALE);
  if (photo.complete && photo.naturalWidth) paintComposite();
}

const lens = { x: -999, y: -999, ready: false };
const target = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  target.x = e.clientX;
  target.y = e.clientY;
  if (!lens.ready) {
    lens.x = target.x;
    lens.y = target.y;
    lens.ready = true;
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!lens.ready) {
    lens.x = W * 0.5;
    lens.y = H * 0.5;
    target.x = lens.x;
    target.y = lens.y;
    lens.ready = true;
  }
  const f = 1 - Math.exp(-FOLLOW * dt);
  lens.x += (target.x - lens.x) * f;
  lens.y += (target.y - lens.y) * f;

  ctx.clearRect(0, 0, W, H);
  if (cache) {
    const cw = off.width;
    const ch = off.height;
    const tick = Math.floor(time * FLICKER);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(6, 8, 11, 0.93)';
    ctx.fillRect(lens.x - R, lens.y - R, R * 2, R * 2);
    ctx.font = `${CELL}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const data = cache.data;
    const x0 = Math.floor((lens.x - R) / CELL) * CELL + CELL / 2;
    const y0 = Math.floor((lens.y - R) / CELL) * CELL + CELL / 2;
    for (let y = y0; y <= lens.y + R; y += CELL) {
      for (let x = x0; x <= lens.x + R; x += CELL) {
        const dx = x - lens.x;
        const dy = y - lens.y;
        if (dx * dx + dy * dy > R * R) continue;
        const sx = Math.min(cw - 1, Math.max(0, Math.round(x * SAMPLE)));
        const sy = Math.min(ch - 1, Math.max(0, Math.round(y * SAMPLE)));
        const i = (sy * cw + sx) * 4;
        const r8 = data[i];
        const g8 = data[i + 1];
        const b8 = data[i + 2];
        const lum = (r8 * 0.2126 + g8 * 0.7152 + b8 * 0.0722) / 255;
        const lg = Math.pow(lum, 0.72); // gamma lift so dark scenes still grow glyphs
        let ci = Math.round(lg * (RAMP.length - 1));
        const hs = Math.sin(x * 12.9898 + y * 78.233 + tick * 37.0) * 43758.5453;
        if (hs - Math.floor(hs) < 0.1) ci = Math.min(RAMP.length - 1, ci + 1);
        if (ci <= 0) continue;
        // normalise the sampled colour so every glyph reads, whatever the photo's exposure
        const mx = Math.max(r8, g8, b8, 24);
        const boost = Math.min(6, (60 + lg * 300) / mx);
        ctx.fillStyle = `rgb(${Math.min(255, Math.round(r8 * boost))},${Math.min(255, Math.round(g8 * boost))},${Math.min(255, Math.round(b8 * boost))})`;
        ctx.fillText(RAMP[ci], x, y);
      }
    }
    ctx.restore();
    // lens chrome: ring, four ticks, and a small mono caption
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.moveTo(lens.x + Math.cos(a) * (R - 5), lens.y + Math.sin(a) * (R - 5));
      ctx.lineTo(lens.x + Math.cos(a) * (R + 4), lens.y + Math.sin(a) * (R + 4));
    }
    ctx.stroke();
    ctx.font = `500 10px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244, 241, 234, 0.62)';
    ctx.fillText(`ASCII · ${CELL}px`, lens.x, lens.y + R + 16);
  }
  requestAnimationFrame(frame);
}

let fontsReady = false;
let photoReady = photo.complete && photo.naturalWidth > 0;
const maybePaint = () => {
  if (fontsReady && photoReady) paintComposite();
};
document.fonts.ready.then(() => {
  fontsReady = true;
  maybePaint();
});
photo.addEventListener('load', () => {
  photoReady = true;
  maybePaint();
});
layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
