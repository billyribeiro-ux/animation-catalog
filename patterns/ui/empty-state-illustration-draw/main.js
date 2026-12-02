/**
 * Empty-state illustration draw: SVG line-art strokes trace themselves sequentially with
 * GSAP DrawSVGPlugin, followed by soft tint fills blooming into place and a gentle reset loop.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const STROKE_DURATION = 0.95; // seconds each stroke group takes to draw
const GROUP_STEP = 0.58; // seconds between starting successive illustration layers
const FILL_DURATION = 0.85; // seconds for the soft watercolor tints to fade in
const HOLD_DURATION = 1.6; // seconds the completed illustration rests before redrafting
const UNDRAW_DURATION = 0.9; // seconds to sweep the strokes clear before restarting
const WARMUP_TIME = 0.35; // seconds pre-advanced on load so the first stroke is already live
// ---------------------------------------------------------------------------------------------

const strokes = gsap.utils.toArray('.draw-stroke');
const fills = gsap.utils.toArray('.soft-fill');
const sparks = gsap.utils.toArray('.spark');
const replayButtons = document.querySelectorAll('[data-replay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const groups = new Map();
strokes.forEach((path) => {
  const id = Number(path.dataset.group || 1);
  if (!groups.has(id)) groups.set(id, []);
  groups.get(id).push(path);
});
const orderedGroups = [...groups.entries()].sort((a, b) => a[0] - b[0]);

function resetState() {
  gsap.set(strokes, { drawSVG: '0% 0%', opacity: 1 });
  gsap.set(fills, { opacity: 0 });
  gsap.set(sparks, { opacity: 0, scale: 0.2 });
}

if (reduced) {
  gsap.set(strokes, { drawSVG: '0% 100%', opacity: 1 });
  gsap.set(fills, { opacity: 1 });
  gsap.set(sparks, { opacity: 1, scale: 1 });
} else {
  resetState();

  const tl = gsap.timeline({ repeat: -1 });
  let cursor = 0;

  orderedGroups.forEach(([, paths]) => {
    tl.to(
      paths,
      {
        drawSVG: '0% 100%',
        duration: STROKE_DURATION,
        stagger: 0.1,
        ease: 'power2.inOut',
      },
      cursor,
    );
    cursor += GROUP_STEP;
  });

  const fillAt = cursor - 0.15;
  tl.to(
    fills,
    {
      opacity: 1,
      duration: FILL_DURATION,
      stagger: 0.08,
      ease: 'power2.out',
    },
    fillAt,
  );

  tl.to(
    sparks,
    {
      opacity: 1,
      scale: 1,
      duration: 0.55,
      stagger: 0.08,
      ease: 'back.out(2.2)',
    },
    fillAt + 0.15,
  );

  const undrawAt = fillAt + FILL_DURATION + HOLD_DURATION;
  tl.to(
    fills,
    { opacity: 0, duration: UNDRAW_DURATION * 0.55, ease: 'power1.in' },
    undrawAt,
  );
  tl.to(
    sparks,
    { opacity: 0, scale: 0.2, duration: UNDRAW_DURATION * 0.45, ease: 'power1.in' },
    undrawAt,
  );
  tl.to(
    strokes,
    {
      drawSVG: '100% 100%',
      duration: UNDRAW_DURATION,
      stagger: { amount: 0.28, from: 'end' },
      ease: 'power2.in',
    },
    undrawAt + 0.1,
  );
  tl.set(strokes, { drawSVG: '0% 0%' }, undrawAt + UNDRAW_DURATION + 0.35);

  tl.time(WARMUP_TIME);

  replayButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tl.restart();
    });
  });
}
