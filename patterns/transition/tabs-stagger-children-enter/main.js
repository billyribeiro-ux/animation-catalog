/**
 * Switching tabs staggers the incoming panel's inner items cleanly from below: eyebrow,
 * title, meta row, body and link each rise into place a beat after the last, while the
 * outgoing panel leaves quickly. The stagger order follows DOM order, so the eye reads
 * the panel in the order it is composed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.95; // seconds each item takes to rise in
const STAGGER = 0.13; // seconds between successive items
const TRAVEL = 36; // px below its seat where each item starts
const EXIT = 0.35; // seconds the outgoing panel takes to leave
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const panels = tabs.map((tab) => document.querySelector(`[data-panel="${tab.dataset.tab}"]`));
let current = 0;
let busy = false;

function select(next) {
  if (next === current || busy) return;
  busy = true;
  const out = panels[current];
  const inn = panels[next];
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));

  gsap.to(out, { autoAlpha: 0, y: -14, duration: EXIT, ease: 'power2.in' });

  // The panel becomes visible immediately; its items are hidden by the from-state below
  // and then rise in, one after another.
  gsap.set(inn, { autoAlpha: 1 });
  gsap.fromTo(
    inn.querySelectorAll('.fx'),
    { y: TRAVEL, autoAlpha: 0 },
    {
      y: 0,
      autoAlpha: 1,
      duration: RISE,
      stagger: STAGGER,
      delay: EXIT * 0.5,
      ease: 'power3.out',
      onComplete: () => {
        busy = false;
      },
    }
  );
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
