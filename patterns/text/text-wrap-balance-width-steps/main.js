/**
 * Text Wrap Balance Width Steps.
 *
 * A scroll-scrubbed column widens continuously from a narrow four-line measure to a full-width
 * single line. Native `text-wrap: balance` redistributes the words at each breakpoint; when the
 * rendered line count changes, the headline steps in with a crisp upward rise.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WIDTH = 348; // px at scroll 0% (four balanced lines at 1280x720)
const MAX_WIDTH = 1120; // px at scroll 100% (one full-width line)
const RISE_PX = 16; // upward step distance on each line-count rebreak
const STEP_DURATION = 0.42; // seconds for each rebreak settle
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const column = document.querySelector('[data-column]');
const headline = document.querySelector('[data-headline]');
const widthOut = document.querySelector('[data-width-out]');
const linesOut = document.querySelector('[data-lines-out]');
const ratioOut = document.querySelector('[data-ratio-out]');
const stepPills = [...document.querySelectorAll('[data-step]')];

let lastLineCount = 0;

function countLines(el) {
  const style = window.getComputedStyle(el);
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.06;
  const height = el.getBoundingClientRect().height;
  return Math.max(1, Math.round(height / lineHeight));
}

function updatePills(lines) {
  const activeKey = lines >= 3 ? '4' : lines === 2 ? '2' : '1';
  stepPills.forEach((pill) => {
    pill.classList.toggle('is-active', pill.dataset.step === activeKey);
  });
}

function applyProgress(progress, animateStep) {
  const clamped = Math.min(1, Math.max(0, progress));
  const maxAllowed = Math.min(MAX_WIDTH, window.innerWidth - 112);
  const minAllowed = Math.min(MIN_WIDTH, maxAllowed);
  const width = Math.round(minAllowed + (maxAllowed - minAllowed) * clamped);

  column.style.width = `${width}px`;
  widthOut.textContent = `${width} px`;
  ratioOut.textContent = `${Math.round((width / maxAllowed) * 100)}%`;

  const lines = countLines(headline);
  linesOut.textContent = `${lines} ${lines === 1 ? 'line' : 'lines'}`;
  updatePills(lines);

  if (lastLineCount !== 0 && lines !== lastLineCount && animateStep && !reduced) {
    gsap.fromTo(
      headline,
      { y: RISE_PX, opacity: 0.72 },
      { y: 0, opacity: 1, duration: STEP_DURATION, ease: 'power3.out', overwrite: 'auto' }
    );
  }
  lastLineCount = lines;
}

document.fonts.ready.then(() => {
  applyProgress(0, false);

  const state = { progress: 0 };
  const tl = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35,
    },
    onUpdate() {
      applyProgress(state.progress, true);
    },
  });

  tl.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

  window.addEventListener('resize', () => {
    ScrollTrigger.refresh();
    applyProgress(state.progress, false);
  });
});
