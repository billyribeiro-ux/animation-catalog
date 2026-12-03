/**
 * Handwritten brush stroke: measures each SVG script path's true length, drives its
 * stroke-dasharray / stroke-dashoffset along a tapered ink-pressure velocity curve, trails
 * a secondary nib-edge stroke for organic weight, and tracks the live brush tip with a dot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 3.8; // seconds for the full wordmark + underline flourish to draw
const HOLD_DURATION = 1.0; // seconds the completed signature rests before resetting
const FADE_DURATION = 0.55; // seconds the finished stroke fades before looping
const TAPER_LAG = 0.045; // normalized lag for the secondary tapered ink edge
const WARMUP = 0.65; // seconds of stroke already drawn on initial frame
// ---------------------------------------------------------------------------------------------

const mainPaths = [...document.querySelectorAll('[data-stroke="main"]')];
const taperPaths = [...document.querySelectorAll('[data-stroke="taper"]')];
const flourishPath = document.querySelector('[data-stroke="flourish"]');
const nibDot = document.querySelector('[data-nib]');
const readout = document.querySelector('[data-readout]');

// Prepare every SVG stroke attribute strictly via JS (never mirrored in CSS).
const strokes = [
  ...mainPaths.map((el, idx) => ({ el, len: el.getTotalLength(), kind: 'main', idx })),
  { el: flourishPath, len: flourishPath.getTotalLength(), kind: 'flourish', idx: 2 },
];
const tapers = taperPaths.map((el, idx) => ({ el, len: el.getTotalLength(), idx }));

const totalLen = strokes.reduce((sum, s) => sum + s.len, 0);
let acc = 0;
strokes.forEach((s) => {
  s.start = acc / totalLen;
  acc += s.len;
  s.end = acc / totalLen;
  s.el.setAttribute('stroke-dasharray', `${s.len} ${s.len + 4}`);
  s.el.setAttribute('stroke-dashoffset', `${s.len}`);
});

tapers.forEach((t, i) => {
  t.start = strokes[i].start;
  t.end = strokes[i].end;
  t.el.setAttribute('stroke-dasharray', `${t.len} ${t.len + 4}`);
  t.el.setAttribute('stroke-dashoffset', `${t.len}`);
});

// Calligraphic ink ease: gentle nib touchdown, swift glide on curves, tapered lift at end.
function inkEase(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 2 * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

const LOOP = DRAW_DURATION + HOLD_DURATION + FADE_DURATION;
const startTime = performance.now();

function render() {
  const elapsed = (performance.now() - startTime) / 1000 + WARMUP;
  const cycle = elapsed % LOOP;

  let drawNorm = 1;
  let alpha = 1;

  if (cycle < DRAW_DURATION) {
    drawNorm = inkEase(cycle / DRAW_DURATION);
  } else if (cycle < DRAW_DURATION + HOLD_DURATION) {
    drawNorm = 1;
  } else {
    drawNorm = 1;
    alpha = Math.max(0, 1 - (cycle - DRAW_DURATION - HOLD_DURATION) / FADE_DURATION);
  }

  let activeTip = null;

  strokes.forEach((s) => {
    const local = Math.max(0, Math.min(1, (drawNorm - s.start) / (s.end - s.start)));
    const easedLocal = s.kind === 'flourish' ? 1 - Math.pow(1 - local, 3) : local;
    const offset = s.len * (1 - easedLocal);
    s.el.setAttribute('stroke-dashoffset', offset.toFixed(2));
    s.el.style.opacity = alpha;

    // Taper stroke width subtly as the nib presses in and lifts out.
    const baseW = s.kind === 'flourish' ? 5.5 : 11;
    const widthPulse = 0.82 + 0.28 * Math.sin(easedLocal * Math.PI);
    s.el.style.strokeWidth = `${(baseW * widthPulse).toFixed(2)}px`;

    if (local > 0 && local < 1) {
      const pt = s.el.getPointAtLength(s.len * easedLocal);
      activeTip = { x: pt.x, y: pt.y, kind: s.kind };
    }
  });

  tapers.forEach((t) => {
    const lagged = Math.max(0, drawNorm - TAPER_LAG);
    const local = Math.max(0, Math.min(1, (lagged - t.start) / (t.end - t.start)));
    const offset = t.len * (1 - local);
    t.el.setAttribute('stroke-dashoffset', offset.toFixed(2));
    t.el.style.opacity = (alpha * 0.52).toFixed(2);
  });

  if (activeTip && cycle < DRAW_DURATION) {
    nibDot.setAttribute('cx', activeTip.x.toFixed(1));
    nibDot.setAttribute('cy', activeTip.y.toFixed(1));
    nibDot.setAttribute('r', activeTip.kind === 'flourish' ? '4.5' : '6.5');
    nibDot.style.opacity = String(alpha);
  } else {
    nibDot.style.opacity = '0';
  }

  readout.textContent = `INK ${String(Math.round(drawNorm * 100)).padStart(2, '0')}%`;
}

render();
gsap.ticker.add(render);
