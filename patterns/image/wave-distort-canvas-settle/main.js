/**
 * Wave Distort Canvas Settle.
 *
 * Pre-renders the cover-fitted photograph with overscan onto an offscreen canvas, then blits
 * horizontal scanlines displaced by a damped multi-harmonic sine wave scrubbed by ScrollTrigger.
 * A subtle specular highlight tracks the steepest wave slopes and fades as the surface settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CANVAS_WIDTH = 960; // internal canvas width for crisp anti-aliased scanlines
const CANVAS_HEIGHT = 540; // internal canvas height
const SLICE_HEIGHT = 2; // scanline strip height in canvas px
const MAX_AMPLITUDE = 42; // peak horizontal liquid displacement in px
const WAVE_CYCLES = 4.2; // number of primary sine crests vertically across the frame
const PHASE_TRAVEL = Math.PI * 2.6; // phase shift as the ripple damps down
const SCRUB = 0.55; // seconds the wave lags behind scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const ampEl = document.querySelector('[data-amp]');
const dampEl = document.querySelector('[data-damp]');

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const OVERSCAN = Math.ceil(MAX_AMPLITUDE * 1.6);
const SRC_W = CANVAS_WIDTH + OVERSCAN * 2;
let sourceCanvas = null;

const state = { progress: 0 };

function prepareSource(img) {
  sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = SRC_W;
  sourceCanvas.height = CANVAS_HEIGHT;
  const sctx = sourceCanvas.getContext('2d');

  const scale = Math.max(SRC_W / img.naturalWidth, CANVAS_HEIGHT / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  sctx.drawImage(img, (SRC_W - drawW) * 0.5, (CANVAS_HEIGHT - drawH) * 0.5, drawW, drawH);

  draw();
}

function draw() {
  if (!sourceCanvas) return;

  const p = state.progress;
  // Exponential-style smooth damping envelope from 1.0 -> 0.0
  const envelope = Math.pow(1 - p, 1.65);
  const amp = MAX_AMPLITUDE * envelope;
  const phase = p * PHASE_TRAVEL;
  const freq = (Math.PI * 2 * WAVE_CYCLES) / CANVAS_HEIGHT;

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  if (amp < 0.08) {
    ctx.drawImage(sourceCanvas, OVERSCAN, 0, CANVAS_WIDTH, CANVAS_HEIGHT, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  } else {
    for (let y = 0; y < CANVAS_HEIGHT; y += SLICE_HEIGHT) {
      const primary = Math.sin(y * freq + phase);
      const harmonic = 0.38 * Math.sin(y * freq * 1.85 - phase * 1.35);
      const dx = (primary + harmonic) * amp;

      ctx.drawImage(
        sourceCanvas,
        OVERSCAN - dx,
        y,
        CANVAS_WIDTH,
        SLICE_HEIGHT,
        0,
        y,
        CANVAS_WIDTH,
        SLICE_HEIGHT,
      );

      // Subtle glossy caustic shimmer along crest slopes
      const slope = Math.cos(y * freq + phase);
      if (slope > 0.2) {
        ctx.fillStyle = `rgba(180, 224, 255, ${(slope - 0.2) * 0.14 * envelope})`;
        ctx.fillRect(0, y, CANVAS_WIDTH, SLICE_HEIGHT);
      }
    }
  }

  ampEl.textContent = `${amp.toFixed(1)} px`;
  dampEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  stateEl.textContent = p < 0.25 ? 'Liquid Ripple' : p < 0.88 ? 'Damping Wave' : 'Mirror Flat';
}

const img = new Image();
img.src = '/assets/abstract-07.jpg';
img.onload = () => prepareSource(img);
if (img.complete && img.naturalWidth) prepareSource(img);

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
