/**
 * Pinned chapter dial. Scroll scrubs one linear proxy that rotates an oversized dial one
 * step counter-clockwise per chapter. Every label is counter-rotated each frame so its text
 * stays level while it travels the ring; the label that lands on the three-o'clock pointer
 * becomes the active chapter and drives the hub number, while the facing copy crossfades on
 * the same timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 72; // degrees between neighbouring chapters on the ring
const SCRUB = 0.9; // seconds the dial lags behind the scroll
// ---------------------------------------------------------------------------------------------

const spin = document.querySelector('[data-dial]');
const posEls = [...document.querySelectorAll('[data-pos]')];
const tags = posEls.map((el) => el.querySelector('[data-tag]'));
const angles = posEls.map((el) => parseFloat(el.style.getPropertyValue('--a')));
const chapters = [...document.querySelectorAll('[data-chapter]')];
const num = document.querySelector('[data-num]');
const hubName = document.querySelector('[data-hubname]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const N = chapters.length;
const state = { r: 0 }; // the dial's rotation in degrees
let current = -1;

function render() {
  spin.style.transform = `rotate(${state.r.toFixed(2)}deg)`;
  posEls.forEach((el, i) => {
    const total = state.r + angles[i];
    tags[i].style.transform = `translate(-50%, -50%) rotate(${(-total).toFixed(2)}deg)`;
  });
  const progress = -state.r / (STEP * (N - 1));
  const idx = Math.round(progress * (N - 1));
  if (idx !== current) {
    current = idx;
    num.textContent = String(idx + 1).padStart(2, '0');
    hubName.textContent = chapters[idx].dataset.hub;
    tags.forEach((tag, i) => tag.classList.toggle('is-active', i === idx));
  }
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

// The dial spins one step counter-clockwise per chapter; chapter 1 rests on the pointer.
tl.to(state, { r: -STEP * (N - 1), ease: 'none', duration: 1, onUpdate: render }, 0);

// Facing copy: chapter 1 is visible at scroll 0, later chapters crossfade around their turn.
gsap.set(chapters.slice(1), { autoAlpha: 0, y: 16 });
for (let i = 1; i < N; i++) {
  const t = i / (N - 1);
  tl.to(chapters[i - 1], { autoAlpha: 0, y: -12, duration: 0.05, ease: 'power2.in' }, t - 0.1);
  tl.to(chapters[i], { autoAlpha: 1, y: 0, duration: 0.06, ease: 'power2.out' }, t - 0.05);
}

render();
