/**
 * Filter chips that move between two rows. The chip that is clicked swells in place while it
 * leaves the flow, so its neighbours slide shut underneath it (Flip), then it shrinks away.
 * A copy of it pops into the other row with a back-out overshoot, pushing that row open, and
 * the result count and matching tags answer the new filter.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const POP_UP = 0.2; // seconds a leaving chip swells before it starts to shrink
const POP_OUT = 0.5; // seconds for the leaving chip to shrink and fade
const POP_IN = 0.55; // seconds for the arriving chip to pop in
const OVERSHOOT = 2.4; // back-out overshoot of the arriving chip
const REFLOW = 0.5; // seconds for the rows to open and close around the chips
const STAGGER = 0.015; // seconds between successive chips in a row
const BASE_HITS = 1284; // roles listed when no filter is set
// ---------------------------------------------------------------------------------------------

const chips = () => [...document.querySelectorAll('.chip')];
const activeRow = document.querySelector('[data-row="active"]');
const poolRow = document.querySelector('[data-row="pool"]');
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let busy = false;

function sync() {
  const labels = new Set([...activeRow.querySelectorAll('.chip')].map((chip) => chip.dataset.label));
  const hits = labels.size ? Math.round(BASE_HITS / (1 + labels.size * 0.9)) : BASE_HITS;
  count.innerHTML = `<b>${hits.toLocaleString('en-US')}</b> open roles`;
  gsap.fromTo(count, { scale: 1.14 }, { scale: 1, duration: seconds(0.4), ease: 'power3.out' });
  document.querySelectorAll('.tags span').forEach((tag) => tag.classList.toggle('is-hit', labels.has(tag.dataset.label)));
}

function move(chip, to) {
  if (busy || chip.dataset.leaving) return;
  busy = true;
  chip.dataset.leaving = '';
  const state = Flip.getState(chips().filter((other) => other !== chip));
  const rect = chip.getBoundingClientRect();
  const row = chip.parentElement.getBoundingClientRect();
  const fresh = chip.cloneNode(true);
  delete fresh.dataset.leaving;
  gsap
    .timeline({ onComplete: () => (busy = false) })
    .to(chip, { scale: 1.14, duration: seconds(POP_UP), ease: 'power2.out' })
    .add(() => {
      // Leave the flow where it stands: the row closes under the chip while it is still visible.
      gsap.set(chip, { position: 'absolute', left: rect.left - row.left, top: rect.top - row.top, zIndex: 2 });
      to.appendChild(fresh);
      gsap.fromTo(fresh, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: seconds(POP_IN), ease: `back.out(${OVERSHOOT})` });
      Flip.from(state, { duration: seconds(REFLOW), ease: 'power2.out', stagger: seconds(STAGGER), absolute: true });
      sync();
    }, seconds(POP_UP))
    .to(chip, { scale: 0.45, opacity: 0, duration: seconds(POP_OUT), ease: 'power1.in' }, seconds(POP_UP))
    .add(() => chip.remove());
}

document.addEventListener('click', (event) => {
  const chip = event.target.closest('.chip');
  if (chip) move(chip, chip.parentElement === activeRow ? poolRow : activeRow);
});
