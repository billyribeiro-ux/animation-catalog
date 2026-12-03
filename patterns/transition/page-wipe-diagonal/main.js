/**
 * Diagonal wipe page transition: a slanted CSS clip-path polygon sweeps cleanly across the
 * viewport to reveal the incoming view, paired with a pixel-locked accent hairline along the cut.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // seconds for the diagonal edge to sweep across the full viewport
const SLANT = 32; // horizontal offset (%) between the top and bottom of the diagonal cut
const EDGE_WIDTH = 0.7; // width (%) of the accent highlight riding along the sweeping seam
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const edge = document.querySelector('[data-edge]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function applyClip(target, progress, direction) {
  const span = 100 + SLANT;
  if (direction > 0) {
    // Sweep left-to-right; left boundary stays at -SLANT so the polygon never self-intersects.
    const xTop = progress * span;
    const xBot = xTop - SLANT;
    target.style.clipPath = `polygon(${-SLANT}% 0%, ${xTop}% 0%, ${xBot}% 100%, ${-SLANT}% 100%)`;
    edge.style.clipPath = `polygon(${xTop - EDGE_WIDTH}% 0%, ${xTop}% 0%, ${xBot}% 100%, ${xBot - EDGE_WIDTH}% 100%)`;
  } else {
    // Sweep right-to-left along the same slant angle.
    const xTop = span - progress * span;
    const xBot = xTop - SLANT;
    target.style.clipPath = `polygon(${xTop}% 0%, ${span}% 0%, ${span}% 100%, ${xBot}% 100%)`;
    edge.style.clipPath = `polygon(${xTop}% 0%, ${xTop + EDGE_WIDTH}% 0%, ${xBot + EDGE_WIDTH}% 100%, ${xBot}% 100%)`;
  }
}

function transitionTo(nextIndex, direction = 1) {
  if (busy || nextIndex === activeIndex) return;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    gsap.set(outgoing, { visibility: 'hidden' });
    gsap.set(incoming, { visibility: 'visible', clipPath: 'none' });
    activeIndex = nextIndex;
    return;
  }

  busy = true;
  const state = { progress: 0 };

  gsap.set(outgoing, { zIndex: 1, visibility: 'visible', pointerEvents: 'none', clipPath: 'none' });
  gsap.set(incoming, { zIndex: 2, visibility: 'visible', pointerEvents: 'none' });
  gsap.set(edge, { visibility: 'visible' });
  applyClip(incoming, 0, direction);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      applyClip(incoming, state.progress, direction);
    },
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.add('is-active');
      incoming.setAttribute('aria-hidden', 'false');
      gsap.set(outgoing, { visibility: 'hidden', zIndex: 0 });
      gsap.set(incoming, { pointerEvents: 'auto', zIndex: 1, clipPath: 'none' });
      gsap.set(edge, { visibility: 'hidden', clipPath: 'none' });
      activeIndex = nextIndex;
      busy = false;
    },
  });
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo(Number(button.dataset.goto), Number(button.dataset.dir || 1));
  });
});
