/**
 * Anamorphic glint. Hovering the wordmark fires a horizontal flare that sweeps along the
 * baseline while a moving clip window carries a bright pass through the letters; the streak
 * fades as it exits. Moving further across the mark refires the sweep from the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.6; // seconds from entry to exit
const WINDOW = 0.2; // width of the bright pass, as a fraction of the word
const START_BACK = 0.12; // streak starts this fraction of the word behind the entry point
const TRAVEL = 1.05; // total travel, as a fraction of the word width
const REFIRE = 0.15; // pointer travel that refires the sweep, as a fraction of the word
// ---------------------------------------------------------------------------------------------

const mark = document.querySelector('[data-mark]');
const shine = document.querySelector('[data-shine]');
const streak = document.querySelector('[data-streak]');

let sweep = null;
let lastX = null;

function fire(px) {
  const w = mark.clientWidth || 1;
  const start = Math.max(-w * 0.15, px - w * START_BACK);
  const end = start + w * TRAVEL;
  if (sweep) sweep.kill();
  const state = { t: 0 };
  sweep = gsap.to(state, {
    t: 1,
    duration: SWEEP,
    ease: 'power1.inOut',
    onUpdate() {
      const x = start + (end - start) * state.t;
      gsap.set(streak, { x, xPercent: -50, yPercent: -50 });
      const l0 = x - (WINDOW * w) / 2;
      const left = Math.max(0, Math.min(1, l0 / w)) * 100;
      const right = (1 - Math.max(0, Math.min(1, (l0 + WINDOW * w) / w))) * 100;
      shine.style.clipPath = 'inset(0% ' + right.toFixed(2) + '% 0% ' + left.toFixed(2) + '%)';
      const fadeIn = Math.min(1, state.t / 0.12);
      const fadeOut = Math.min(1, (1 - state.t) / 0.18);
      gsap.set(streak, { opacity: Math.min(fadeIn, fadeOut) });
    },
    onComplete() {
      sweep = null;
      gsap.set(streak, { opacity: 0 });
      shine.style.clipPath = 'inset(0% 100% 0% 100%)';
    },
  });
}

mark.addEventListener('pointerenter', (event) => {
  const box = mark.getBoundingClientRect();
  const px = event.clientX - box.left;
  fire(px);
  lastX = px;
});

mark.addEventListener('pointermove', (event) => {
  const box = mark.getBoundingClientRect();
  const px = event.clientX - box.left;
  if (lastX === null) lastX = px;
  if (Math.abs(px - lastX) > mark.clientWidth * REFIRE) fire(px);
  lastX = px;
});
