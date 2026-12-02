/**
 * Progress ring. The arc is an SVG circle whose dash is exactly its circumference; tweening a
 * single value from 0 to 100 moves the dash offset, so the ring draws itself clockwise from
 * twelve o'clock while the figure and file count follow. At 100% the ring turns green and the
 * readout swaps to a check.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1.15; // seconds to draw the ring from empty to full
const DELAY = 0.12; // seconds after the click before the ring starts
const EASE = 'power2.inOut';
const FILES = 1284; // files in the library, for the count under the ring
const CHECKPOINTS = [18, 46, 74, 100]; // percent at which each waiting file is marked backed up
const DONE_COLOR = '#62e08b';
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const figure = document.querySelector('[data-figure]');
const label = document.querySelector('[data-label]');
const live = document.querySelector('[data-live]');
const done = document.querySelector('[data-done]');
const count = document.querySelector('[data-count]');
const button = document.querySelector('[data-start]');
const chips = gsap.utils.toArray('[data-chip]');
const CIRCUMFERENCE = ring.getTotalLength();
const state = { value: 0 };
const settled = chips.map(() => false);
let busy = false;

gsap.set(ring, { strokeDasharray: CIRCUMFERENCE, strokeDashoffset: CIRCUMFERENCE });
gsap.set(done, { autoAlpha: 0, scale: 0.88 });

function paint() {
  const value = state.value;
  ring.style.strokeDashoffset = CIRCUMFERENCE * (1 - value / 100);
  figure.textContent = `${Math.round(value)}%`;
  count.textContent = Math.round((FILES * value) / 100).toLocaleString('en-US');
  CHECKPOINTS.forEach((at, i) => {
    if (value >= at && !settled[i]) {
      settled[i] = true;
      chips[i].classList.add('is-done');
      chips[i].textContent = 'Backed up';
      gsap.fromTo(chips[i], { scale: 1.16 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    }
  });
}

function run() {
  if (busy) return;
  busy = true;
  button.disabled = true;
  button.textContent = 'Backing up…';
  chips.forEach((chip) => {
    chip.classList.remove('is-done');
    chip.textContent = 'Pending';
  });
  settled.forEach((_, i) => (settled[i] = false));
  gsap.set(ring, { stroke: '#f2efe9' });
  gsap.set(done, { autoAlpha: 0, scale: 0.88 });
  gsap.set(live, { autoAlpha: 1 });
  label.textContent = 'Backing up';
  state.value = 0;
  paint();

  gsap
    .timeline({ onComplete: finish })
    .to(state, { value: 100, duration: DRAW, ease: EASE, onUpdate: paint }, DELAY);
}

function finish() {
  gsap.to(ring, { stroke: DONE_COLOR, duration: 0.5 });
  gsap.to(live, { autoAlpha: 0, duration: 0.25 });
  gsap.to(done, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'back.out(2)' });
  button.disabled = false;
  button.textContent = 'Back up again';
  busy = false;
}

button.addEventListener('click', run);
paint();
