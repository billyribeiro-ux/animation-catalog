/**
 * Frame-sequence scrub.
 *
 * All 48 turntable frames are buffered up front. The pointer's horizontal position across
 * the viewer is the scrub position; the shown position chases it through an exponential
 * ease, so the sequence glides forward and backward and keeps travelling briefly after the
 * pointer stops. One frame is drawn at a time onto a single canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAMES = 48; // frames in the sequence
const START_POS = 0.62; // scrub position on load
const CHASE = 7; // how fast the shown position chases the pointer (1/s)
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frameEl = document.querySelector('[data-frame]');
const dirEl = document.querySelector('[data-dir]');
const statusEl = document.querySelector('[data-status]');
const ticksBox = document.querySelector('[data-ticks]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const imgs = [];
let loaded = 0;
for (let i = 0; i < FRAMES; i++) {
  const img = new Image();
  img.onload = () => {
    loaded++;
  };
  img.src = `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
  imgs.push(img);
}

const ticks = [];
for (let i = 0; i < FRAMES; i++) {
  const tick = document.createElement('i');
  ticksBox.appendChild(tick);
  ticks.push(tick);
}

let vw = 1;
let vh = 1;
let rect = null;
function resize() {
  vw = Math.max(2, viewport.clientWidth);
  vh = Math.max(2, viewport.clientHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rect = viewport.getBoundingClientRect();
}
new ResizeObserver(resize).observe(viewport);
resize();

let target = START_POS;
let pos = START_POS;
let shownIdx = -1;
let paintedIdx = -1;

viewport.addEventListener('pointermove', (event) => {
  target = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const drift = target - pos;
  pos += drift * Math.min(1, dt * CHASE);
  const idx = Math.max(0, Math.min(FRAMES - 1, Math.round(pos * (FRAMES - 1))));

  if (idx !== shownIdx) {
    if (shownIdx >= 0) ticks[shownIdx].classList.remove('on');
    ticks[idx].classList.add('on');
    shownIdx = idx;
    frameEl.textContent = String(idx).padStart(3, '0');
  }
  const img = imgs[idx];
  if (img.complete && img.naturalWidth > 0 && paintedIdx !== idx) {
    const scale = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (vw - dw) / 2, (vh - dh) / 2, dw, dh);
    paintedIdx = idx;
  }
  dirEl.textContent = drift > 0.003 ? '▶' : drift < -0.003 ? '◀' : '·';
  statusEl.textContent = loaded < FRAMES ? `buffering ${loaded}/${FRAMES}` : 'buffer full · scrub ← →';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
