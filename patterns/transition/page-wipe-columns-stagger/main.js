/**
 * Staggered vertical column page wipe.
 * Columns scale up from the bottom edge with a left-to-right stagger to cover the viewport,
 * swap the active view at the midpoint, then retract toward the top edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = 7;
const COVER_DURATION = 0.55;
const REVEAL_DURATION = 0.65;
const STAGGER = 0.05;
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-columns]');
const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];

container.style.gridTemplateColumns = `repeat(${COLUMNS}, 1fr)`;
const bars = Array.from({ length: COLUMNS }, () => {
  const bar = document.createElement('div');
  bar.className = 'column';
  container.appendChild(bar);
  return bar;
});

let active = 0;
let busy = false;

function swapView(next) {
  views[active].classList.remove('is-active');
  views[next].classList.add('is-active');
  active = next;
}

function transition() {
  if (busy) return;
  busy = true;
  const next = (active + 1) % views.length;

  gsap.set(bars, { scaleY: 0, transformOrigin: 'bottom center' });

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  tl.to(bars, {
    scaleY: 1,
    duration: COVER_DURATION,
    stagger: STAGGER,
    ease: EASE,
  })
    .add(() => {
      swapView(next);
      gsap.set(bars, { transformOrigin: 'top center' });
    })
    .to(bars, {
      scaleY: 0,
      duration: REVEAL_DURATION,
      stagger: STAGGER,
      ease: EASE,
    });
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
