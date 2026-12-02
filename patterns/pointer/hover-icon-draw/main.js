/**
 * Hover icon draw: each SVG icon rests as a faint architectural ghost; hovering its card
 * draws the foreground ink and accent strokes sequentially with DrawSVGPlugin, while
 * reversing smoothly back to the blueprint lines on leave.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const STROKE_DURATION = 0.52; // seconds each individual SVG stroke takes to draw
const STROKE_STAGGER = 0.16; // seconds between successive strokes starting
const EASE = 'power2.inOut'; // stroke drawing curve
const REVERSE_SCALE = 1.65; // speed multiplier when undrawing on pointer leave
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-draw-card]').forEach((card) => {
  const strokes = [...card.querySelectorAll('[data-stroke]')];
  const rule = card.querySelector('[data-rule]');
  const pct = card.querySelector('[data-pct]');
  const progress = { value: 0 };

  gsap.set(strokes, { drawSVG: '0%' });

  const tl = gsap.timeline({
    paused: true,
    onUpdate() {
      pct.textContent = `${String(Math.round(progress.value * 100)).padStart(2, '0')}%`;
    },
  });

  const total = STROKE_DURATION + STROKE_STAGGER * (strokes.length - 1);

  tl.to(
    strokes,
    {
      drawSVG: '0% 100%',
      duration: STROKE_DURATION,
      stagger: STROKE_STAGGER,
      ease: EASE,
    },
    0
  )
    .to(rule, { scaleX: 1, duration: total, ease: 'power2.out' }, 0)
    .to(progress, { value: 1, duration: total, ease: 'none' }, 0);

  card.addEventListener('pointerenter', () => {
    card.classList.add('is-active');
    tl.timeScale(1).play();
  });

  card.addEventListener('pointerleave', () => {
    card.classList.remove('is-active');
    tl.timeScale(REVERSE_SCALE).reverse();
  });
});
