/**
 * Scan Bar Wireframe to Photo.
 *
 * Renders a dark blueprint of grid lines, crosses and contour arcs on a small offscreen
 * canvas, then a scrubbed scanline reveals a pre-composited photo-behind-blueprint buffer
 * column by column, led by a glowing cyan calibration bar with a soft trailing gradient.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_WIDTH = 480; // offscreen composite buffer width (small for fast draws)
const BUFFER_HEIGHT = 300; // offscreen composite buffer height (16:10)
const SCAN_SOFTNESS = 26; // trailing column feather behind the cyan bar
const BAR_WIDTH = 3; // hot core width of the calibration bar in buffer px
const GRID_STEP = 24; // blueprint grid spacing in buffer px
const SCRUB = 0.5; // seconds the scan head lags behind scroll
// ---------------------------------------------------------------------------------------------

const scanner = document.querySelector('.scanner');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const xEl = document.querySelector('[data-x]');
const colsEl = document.querySelector('[data-cols]');
const statusEl = document.querySelector('[data-status]');

canvas.width = BUFFER_WIDTH;
canvas.height = BUFFER_HEIGHT;

const state = { progress: 0 };
let base = null; // blueprint layer (pre-rendered offscreen)
let composite = null; // photo-over-blueprint result (pre-composited once)
let colsTotal = Math.floor(BUFFER_WIDTH / 2);

function buildBlueprint(bctx) {
  bctx.fillStyle = '#04161a';
  bctx.fillRect(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);

  bctx.strokeStyle = 'rgba(90, 223, 230, 0.28)';
  bctx.lineWidth = 1;
  for (let x = 0; x <= BUFFER_WIDTH; x += GRID_STEP) {
    bctx.beginPath();
    bctx.moveTo(x + 0.5, 0);
    bctx.lineTo(x + 0.5, BUFFER_HEIGHT);
    bctx.stroke();
  }
  for (let y = 0; y <= BUFFER_HEIGHT; y += GRID_STEP) {
    bctx.beginPath();
    bctx.moveTo(0, y + 0.5);
    bctx.lineTo(BUFFER_WIDTH, y + 0.5);
    bctx.stroke();
  }

  // Registration crosses at intersections
  bctx.strokeStyle = 'rgba(90, 223, 230, 0.5)';
  for (let x = GRID_STEP; x < BUFFER_WIDTH; x += GRID_STEP * 2) {
    for (let y = GRID_STEP; y < BUFFER_HEIGHT; y += GRID_STEP * 2) {
      bctx.beginPath();
      bctx.moveTo(x - 4, y + 0.5);
      bctx.lineTo(x + 4, y + 0.5);
      bctx.moveTo(x + 0.5, y - 4);
      bctx.lineTo(x + 0.5, y + 4);
      bctx.stroke();
    }
  }

  // Contour arcs suggesting the artwork's geography
  bctx.strokeStyle = 'rgba(90, 223, 230, 0.42)';
  bctx.lineWidth = 1.2;
  const cx = BUFFER_WIDTH * 0.5;
  const cy = BUFFER_HEIGHT * 0.52;
  for (let r = 26; r < 200; r += 22) {
    bctx.beginPath();
    bctx.ellipse(cx, cy, r, r * 0.62, -0.22, 0, Math.PI * 2);
    bctx.stroke();
  }
}

function prepare(img) {
  // Blueprint layer
  base = document.createElement('canvas');
  base.width = BUFFER_WIDTH;
  base.height = BUFFER_HEIGHT;
  buildBlueprint(base.getContext('2d'));

  // Pre-composite photo over blueprint once
  composite = document.createElement('canvas');
  composite.width = BUFFER_WIDTH;
  composite.height = BUFFER_HEIGHT;
  const cctx = composite.getContext('2d');
  cctx.drawImage(base, 0, 0);
  const scale = Math.max(BUFFER_WIDTH / img.naturalWidth, BUFFER_HEIGHT / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  cctx.globalAlpha = 1;
  cctx.drawImage(img, (BUFFER_WIDTH - dw) * 0.5, (BUFFER_HEIGHT - dh) * 0.5, dw, dh);

  colsTotal = Math.ceil(BUFFER_WIDTH / 2);
  draw();
}

function draw() {
  const p = state.progress;
  const headX = p * (BUFFER_WIDTH + SCAN_SOFTNESS);

  ctx.clearRect(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);
  ctx.fillStyle = '#04161a';
  ctx.fillRect(0, 0, BUFFER_WIDTH, BUFFER_HEIGHT);

  // Blueprint across whole frame
  ctx.drawImage(base, 0, 0);

  // Digitized photo columns, revealed up to scan head
  const revealedW = Math.max(0, Math.min(BUFFER_WIDTH, headX));
  if (revealedW > 0) {
    ctx.drawImage(composite, 0, 0, revealedW, BUFFER_HEIGHT, 0, 0, revealedW, BUFFER_HEIGHT);
  }

  // Trailing glow gradient behind the bar
  const tailStart = Math.max(0, headX - SCAN_SOFTNESS);
  const tailW = headX - tailStart;
  if (tailW > 0 && headX <= BUFFER_WIDTH) {
    const grad = ctx.createLinearGradient(tailStart, 0, headX, 0);
    grad.addColorStop(0, 'rgba(90, 223, 230, 0)');
    grad.addColorStop(0.75, 'rgba(90, 223, 230, 0.28)');
    grad.addColorStop(1, 'rgba(190, 250, 255, 0.6)');
    ctx.fillStyle = grad;
    ctx.fillRect(tailStart, 0, tailW, BUFFER_HEIGHT);
  }

  // Hot calibration bar
  if (headX > 0 && headX <= BUFFER_WIDTH + BAR_WIDTH) {
    ctx.fillStyle = 'rgba(196, 251, 255, 0.95)';
    ctx.fillRect(Math.min(headX, BUFFER_WIDTH - BAR_WIDTH), 0, BAR_WIDTH, BUFFER_HEIGHT);
    ctx.fillStyle = 'rgba(90, 223, 230, 0.32)';
    ctx.fillRect(Math.min(headX, BUFFER_WIDTH - BAR_WIDTH) - 5, 0, 5, BUFFER_HEIGHT);
  }

  const xPct = Math.min(100, (headX / BUFFER_WIDTH) * 100);
  const cols = Math.min(colsTotal, Math.floor((revealedW / BUFFER_WIDTH) * colsTotal));
  xEl.textContent = `${xPct.toFixed(1)}%`;
  colsEl.textContent = `${cols} / ${colsTotal}`;
  statusEl.textContent = p >= 0.99 ? 'Complete' : p > 0.02 ? 'Scanning' : 'Queued';
}

const img = new Image();
img.src = '/assets/abstract-04.jpg';
img.onload = () => prepare(img);
if (img.complete && img.naturalWidth) prepare(img);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: draw,
  },
  0,
);
