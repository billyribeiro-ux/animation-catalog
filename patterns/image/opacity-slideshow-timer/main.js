/**
 * Timed crossfade slideshow: four plates are stacked and every opacity is a pure function of
 * the clock — each plate holds fully visible, crossfades into the next, and the cycle
 * repeats. Dots, a per-slide timer line and a counter report where the loop is, so the
 * slideshow can warm-start, loop or seek without keeping any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 1; // seconds a plate holds fully visible
const FADE = 0.9; // seconds of crossfade into the next plate
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const timerFill = document.querySelector('[data-timer]');
const counter = document.querySelector('[data-counter]');

const COUNT = slides.length;
const CYCLE = HOLD + FADE;
const TOTAL = CYCLE * COUNT;

function frame(now) {
  const t = ((now / 1000) % TOTAL + TOTAL) % TOTAL; // rAF hands us milliseconds
  const index = Math.floor(t / CYCLE);
  const local = t - index * CYCLE;
  const fading = local >= HOLD;
  const f = fading ? (local - HOLD) / FADE : 0;
  const next = (index + 1) % COUNT;

  slides.forEach((slide, i) => {
    let alpha;
    if (!fading) alpha = i === index ? 1 : 0;
    else if (i === index) alpha = 1 - f;
    else if (i === next) alpha = f;
    else alpha = 0;
    slide.style.opacity = alpha.toFixed(3);
  });

  const active = fading ? next : index;
  dots.forEach((dot, i) => dot.classList.toggle('active', i === active));
  timerFill.style.transform = `scaleX(${(local / CYCLE).toFixed(3)})`;
  counter.textContent = `${String(active + 1).padStart(2, '0')} / ${String(COUNT).padStart(2, '0')}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
