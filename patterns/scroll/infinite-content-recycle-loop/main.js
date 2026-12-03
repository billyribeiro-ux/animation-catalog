/**
 * Infinite content recycle loop.
 *
 * Scroll drives one modular offset. Each entry lives on a ring: its position is its base
 * slot minus the offset, wrapped into the loop length, so an entry that leaves through the
 * top re-enters at the bottom and the column never runs out. The entry nearest the centre
 * lifts into focus; a hairline slot marks the reading line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLES = 2.4; // full loops completed across the scroll range
const STEP = 150; // px from one entry slot to the next
const FOCUS = 310; // px of centre fall-off for the focus emphasis
const SCRUB = 0.9; // seconds the loop lags behind the scroll
// ---------------------------------------------------------------------------------------------

const col = document.querySelector('[data-col]');
const entries = [...col.children];
const readout = document.querySelector('[data-readout]');
const N = entries.length;
const LOOP = N * STEP;
const HALF = LOOP / 2;
const state = { p: 0 };

function layout() {
  const offset = state.p * CYCLES * LOOP;
  entries.forEach((el, i) => {
    const rel = (((i * STEP - offset) % LOOP) + LOOP) % LOOP;
    const y = rel - HALF; // ring position, centred on the reading line
    const focus = Math.max(0, 1 - Math.abs(y) / FOCUS);
    el.style.transform = `translate(-50%, ${y.toFixed(1)}px) scale(${(1 + focus * 0.1).toFixed(3)})`;
    el.style.opacity = (0.16 + 0.84 * focus).toFixed(3);
    el.classList.toggle('is-focus', focus > 0.82);
  });
  readout.textContent = String(Math.round(state.p * 2400)).padStart(4, '0');
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
      layout();
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

layout();
