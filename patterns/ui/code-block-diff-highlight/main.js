/**
 * Code block diff highlight: sweeps red and green highlight bands across removed
 * and added lines with staggered gutter signs when toggled.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 0.9; // seconds for each highlight band to sweep across
const STAGGER = 0.16; // seconds between successive diff lines
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const toggleBtn = document.querySelector('[data-toggle]');
const diffRows = [...document.querySelectorAll('[data-diff]')];
const bgs = diffRows.map((row) => row.querySelector('.bg'));
const signs = diffRows.map((row) => row.querySelector('.sign'));

let highlighted = false;
let activeTl = null;

function setHighlighted(next) {
  highlighted = next;
  toggleBtn.textContent = highlighted ? 'Clear highlights' : 'Highlight diff';

  if (activeTl) activeTl.kill();
  activeTl = gsap.timeline();

  if (highlighted) {
    activeTl
      .to(bgs, { scaleX: 1, duration: SWEEP_DURATION, stagger: STAGGER, ease: EASE }, 0)
      .to(signs, { opacity: 1, duration: 0.35, stagger: STAGGER, ease: 'power1.out' }, 0.15);
  } else {
    activeTl
      .to(signs, { opacity: 0, duration: 0.25, stagger: 0.05 }, 0)
      .to(bgs, { scaleX: 0, duration: 0.55, stagger: 0.06, ease: 'power2.inOut' }, 0.05);
  }
}

toggleBtn.addEventListener('click', () => setHighlighted(!highlighted));
