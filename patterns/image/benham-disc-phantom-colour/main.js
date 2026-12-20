/**
 * Benham's disc — the phantom-colour top.
 *
 * The plate prints nothing but black and white: a solid half-disc and four arc bands on the
 * other half. Pressing the plate and dragging sideways sets a signed spin rate — drag further
 * for a faster spin, drag the other way to reverse it — and the plate keeps spinning at
 * whatever rate it was left at. From that rate alone the white rings between the arcs report
 * Fechner colours: a red-orange and a steel blue-green that deepen as the spin rises and swap
 * rings when the direction flips. The report chips and the rate gauge are driven by the same
 * value that tints the rings, so what the page says always matches what the eye sees. At rest
 * the tint is exactly zero and the plate is strictly monochrome.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const MAX_RATE = 6.0;      // revolutions per second at a full drag
const DRAG_FULL = 200;     // pixels of drag that correspond to MAX_RATE
const DISC = { x: 780, y: 380, r: 230 };
const BANDS = [[0.30, 0.44], [0.52, 0.64], [0.70, 0.79], [0.86, 0.94]]; // printed black arcs
const RINGS = [[0.0, 0.30], [0.44, 0.52], [0.64, 0.70], [0.79, 0.86], [0.94, 1.0]]; // white rings
const TINT_ALPHA = 0.62;   // phantom tint strength at the full rate
const TINT_GAMMA = 0.65;   // rate-to-tint response curve
const COL_WARM = [232, 101, 47];
const COL_COOL = [62, 127, 196];
const PLATE_WHITE = '#f9f4e6';
const PLATE_BLACK = '#201a12';
const SMOOTH = 12;         // how fast the displayed rate follows the dragged rate, per second
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('.disc-hit');
const rateEl = document.querySelector('[data-rate]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');
const swatchWarm = document.querySelector('[data-warm]');
const swatchCool = document.querySelector('[data-cool]');
const chipWarm = document.querySelector('[data-chip="warm"]');
const chipCool = document.querySelector('[data-chip="cool"]');
const warmSub = document.querySelector('[data-warm-sub]');
const coolSub = document.querySelector('[data-cool-sub]');

let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;
let theta = 0;
let rate = 0;
let targetRate = 0;
let dragging = false;
let dragX0 = 0;
let last = null;

function layout() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = Math.min(w / DESIGN_W, h / DESIGN_H);
  ox = (w - DESIGN_W * scale) / 2;
  oy = (h - DESIGN_H * scale) / 2;
  document.documentElement.style.setProperty('--u', String(Math.round(scale * 1000) / 1000));
  document.body.classList.toggle('compact', scale < 0.5);
  // The hit area must sit exactly on the drawn disc, letterboxing included.
  hit.style.left = `${ox + 545 * scale}px`;
  hit.style.top = `${oy + 145 * scale}px`;
  hit.style.width = `${470 * scale}px`;
  hit.style.height = `${470 * scale}px`;
}

const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;

function sector(r0, r1, a0, a1, fill) {
  ctx.beginPath();
  ctx.arc(0, 0, r1, a0, a1);
  ctx.arc(0, 0, Math.max(0.5, r0), a1, a0, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function render() {
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#f2ecdf';
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const k = Math.min(1, Math.abs(rate) / MAX_RATE);
  const tintA = TINT_ALPHA * Math.pow(k, TINT_GAMMA);

  // Stand: shadow, post and plinth, all behind the disc.
  ctx.fillStyle = 'rgba(60, 48, 30, 0.16)';
  ctx.beginPath();
  ctx.ellipse(DISC.x, 652, 200, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c2f21';
  ctx.fillRect(DISC.x - 8, DISC.y, 16, 254);
  ctx.fillStyle = '#4a3a28';
  ctx.beginPath();
  ctx.roundRect(660, 632, 240, 26, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 220, 0.12)';
  ctx.fillRect(660, 632, 240, 2);

  // The plate itself.
  ctx.save();
  ctx.translate(DISC.x, DISC.y);
  ctx.rotate(theta);
  ctx.beginPath();
  ctx.arc(0, 0, DISC.r, 0, Math.PI * 2);
  ctx.fillStyle = PLATE_WHITE;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, DISC.r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.closePath();
  ctx.fillStyle = PLATE_BLACK;
  ctx.fill();
  for (const [r0, r1] of BANDS) {
    sector(r0 * DISC.r, r1 * DISC.r, -Math.PI / 2, Math.PI / 2, PLATE_BLACK);
  }
  if (tintA > 0.004) {
    const warmOnEdge = rate >= 0;
    RINGS.forEach(([r0, r1], i) => {
      const warm = (i === 0 || i === RINGS.length - 1) === warmOnEdge;
      sector(Math.max(r0 * DISC.r, 1), r1 * DISC.r, -Math.PI / 2, Math.PI / 2, rgba(warm ? COL_WARM : COL_COOL, tintA));
    });
  }
  ctx.fillStyle = PLATE_BLACK;
  ctx.fillRect(DISC.r - 13, -2.5, 13, 5); // rim tick: shows the phase of the spin
  ctx.beginPath();
  ctx.arc(0, 0, DISC.r, 0, Math.PI * 2);
  ctx.strokeStyle = '#221c14';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Brass hub over the spindle.
  ctx.fillStyle = '#b08a4a';
  ctx.beginPath();
  ctx.arc(DISC.x, DISC.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d5426';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#3c2f21';
  ctx.beginPath();
  ctx.arc(DISC.x, DISC.y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Paper vignette.
  const vig = ctx.createRadialGradient(640, 380, 340, 640, 380, 800);
  vig.addColorStop(0, 'rgba(88, 70, 44, 0)');
  vig.addColorStop(1, 'rgba(88, 70, 44, 0.10)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

function syncDom() {
  const k = Math.min(1, Math.abs(rate) / MAX_RATE);
  const mag = Math.abs(rate);
  const txt = `${mag.toFixed(1)} rev/s`;
  if (rateEl.textContent !== txt) rateEl.textContent = txt;
  fillEl.style.transform = `scaleX(${k.toFixed(4)})`;
  let state;
  if (mag < 0.25) state = 'At rest — the plate prints no colour';
  else if (k < 0.97) state = `Spinning ${rate > 0 ? 'clockwise' : 'counter-clockwise'} — the eye reports colour`;
  else state = 'Full rate — the phantom report resolved';
  if (stateEl.textContent !== state) stateEl.textContent = state;
  const a = (0.72 * k).toFixed(3);
  const warmLayer = `linear-gradient(rgba(232, 101, 47, ${a}), rgba(232, 101, 47, ${a}))`;
  const coolLayer = `linear-gradient(rgba(62, 127, 196, ${a}), rgba(62, 127, 196, ${a}))`;
  if (swatchWarm.style.backgroundImage !== warmLayer) swatchWarm.style.backgroundImage = warmLayer;
  if (swatchCool.style.backgroundImage !== coolLayer) swatchCool.style.backgroundImage = coolLayer;
  const op = (0.55 + 0.45 * k).toFixed(3);
  chipWarm.style.opacity = op;
  chipCool.style.opacity = op;
  // The captions are derived from the same sign that assigns the tints, so they can never
  // disagree with the drawing: clockwise puts the warm report on the hub ring and the rim,
  // reversed it moves to the rings between the arcs.
  let warmText;
  let coolText;
  if (mag < 0.25) {
    warmText = 'no report at rest';
    coolText = 'spin the plate to begin';
  } else if (rate >= 0) {
    warmText = 'now on the hub ring and the rim';
    coolText = 'now on the rings between the arcs';
  } else {
    warmText = 'now on the rings between the arcs';
    coolText = 'now on the hub ring and the rim';
  }
  if (warmSub.textContent !== warmText) warmSub.textContent = warmText;
  if (coolSub.textContent !== coolText) coolSub.textContent = coolText;
}

hit.addEventListener('pointerdown', (e) => {
  dragging = true;
  dragX0 = e.clientX;
  try {
    hit.setPointerCapture(e.pointerId);
  } catch (err) {
    /* capture is a convenience; the drag still works without it */
  }
  hit.classList.add('grabbing');
  e.preventDefault();
});
hit.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - dragX0;
  targetRate = Math.max(-MAX_RATE, Math.min(MAX_RATE, (dx / DRAG_FULL) * MAX_RATE));
});
const release = () => {
  dragging = false;
  hit.classList.remove('grabbing');
};
hit.addEventListener('pointerup', release);
hit.addEventListener('pointercancel', release);

function frame(now) {
  if (last === null) last = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  rate += (targetRate - rate) * Math.min(1, dt * SMOOTH);
  theta = (theta + rate * Math.PI * 2 * dt) % (Math.PI * 2);
  render();
  syncDom();
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
