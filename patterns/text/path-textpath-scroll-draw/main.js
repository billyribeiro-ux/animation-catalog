/**
 * TextPath scroll draw: a scrubbed ScrollTrigger timeline draws an SVG Bézier stroke with
 * DrawSVGPlugin while progressively revealing per-character <tspan> glyphs along the matching
 * <textPath> and advancing a cobalt nib reticle along the curve.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'CURVED TYPE DRAWS ALONG THE VECTOR AS YOU SCROLL';
const SCRUB = 0.85; // seconds the path draw smooths behind scroll
const MIN_DRAW = 0.22; // portion of path already drawn at scroll 0 so opening frame reads clearly
const START_OFFSET_PCT = 3.5; // textPath startOffset percentage along the curve
const LEAD_WINDOW = 0.055; // fractional path width over which incoming glyphs fade and tint
const NIB_COLOR = '#1c4be8';
const INK_COLOR = '#10131c';
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const drawPath = document.querySelector('[data-draw-path]');
const curveText = document.querySelector('[data-curve-text]');
const textPathEl = document.querySelector('[data-textpath]');
const nibGroup = document.querySelector('[data-nib]');
const arcEl = document.querySelector('[data-arc]');
const coordsEl = document.querySelector('[data-coords]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');

// Build one <tspan> per character inside the <textPath> so each glyph reveals along the arc.
const spans = [...MESSAGE].map((char) => {
  const span = document.createElementNS(SVG_NS, 'tspan');
  span.textContent = char;
  textPathEl.appendChild(span);
  return { el: span, frac: 0 };
});

const pathLength = drawPath.getTotalLength();
const state = { progress: 0 };

function measureGlyphPositions() {
  const startPx = (START_OFFSET_PCT / 100) * pathLength;
  let textLen = 0;
  try {
    textLen = textPathEl.getComputedTextLength();
  } catch {
    textLen = pathLength * 0.88;
  }
  if (!textLen || !Number.isFinite(textLen)) textLen = pathLength * 0.88;

  // Measure actual cumulative substring advance so wide and narrow letters reveal on time.
  for (let i = 0; i < spans.length; i++) {
    let px = ((i + 0.5) / spans.length) * textLen;
    try {
      const before = i === 0 ? 0 : curveText.getSubStringLength(0, i);
      const after = curveText.getSubStringLength(0, i + 1);
      px = (before + after) * 0.5;
    } catch {
      // Fallback to proportional spacing if metrics are unavailable.
    }
    spans[i].frac = gsap.utils.clamp(0.02, 0.99, (startPx + px) / pathLength);
  }
}

function render(progress) {
  const p = gsap.utils.clamp(0, 1, progress);
  const drawFrac = MIN_DRAW + (1 - MIN_DRAW) * p;
  const drawPct = (drawFrac * 100).toFixed(2);

  gsap.set(drawPath, { drawSVG: `0% ${drawPct}%` });

  const pt = drawPath.getPointAtLength(pathLength * drawFrac);
  nibGroup.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

  for (let i = 0; i < spans.length; i++) {
    const item = spans[i];
    const delta = drawFrac - item.frac;
    if (delta >= LEAD_WINDOW) {
      item.el.setAttribute('fill-opacity', '1');
      item.el.setAttribute('fill', INK_COLOR);
    } else if (delta > 0) {
      const alpha = gsap.utils.clamp(0, 1, delta / LEAD_WINDOW);
      item.el.setAttribute('fill-opacity', alpha.toFixed(3));
      item.el.setAttribute('fill', NIB_COLOR);
    } else {
      item.el.setAttribute('fill-opacity', '0');
    }
  }

  arcEl.textContent = `${String(Math.round(drawFrac * 100)).padStart(3, '0')}%`;
  coordsEl.textContent = `${String(Math.round(pt.x)).padStart(4, '0')}, ${String(Math.round(pt.y)).padStart(3, '0')}`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

// Measure and draw the initial scroll-0 state synchronously before building the timeline.
measureGlyphPositions();
render(0);

document.fonts.ready.then(() => {
  measureGlyphPositions();
  render(state.progress);
});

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
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.progress),
  },
  0
);
