/**
 * Page fade through black: a full-stage blackout veil fades over the outgoing page, holds
 * briefly at pure black while the route swaps unseen, and fades away to reveal the next page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE_OUT = 0.72; // seconds for the blackout veil to cover the outgoing view
const HOLD = 0.28; // seconds held at pure black while views swap
const FADE_IN = 0.85; // seconds for the veil to lift off the incoming view
const OUT_EASE = 'power1.inOut';
const IN_EASE = 'power2.out';
const CUE_LABELS = ['Reel 01 · Nocturne in Silver', 'Reel 02 · Solar Meridian'];
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const tabs = [...document.querySelectorAll('.nav-tab')];
const veil = document.querySelector('[data-veil]');
const cue = document.querySelector('[data-cue]');
const cueLabel = document.querySelector('[data-cue-label]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  tabs.forEach((tab, index) => tab.classList.toggle('is-current', index === nextIndex));
  activeIndex = nextIndex;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];
  cueLabel.textContent = CUE_LABELS[nextIndex];

  gsap.set(veil, { pointerEvents: 'auto', opacity: 0 });
  gsap.set(cue, { opacity: 0, y: 6 });
  gsap.set(incoming, { opacity: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(veil, { pointerEvents: 'none' });
      gsap.set(outgoing, { clearProps: 'opacity,transform' });
      gsap.set(incoming, { clearProps: 'opacity,transform' });
      busy = false;
    },
  });

  // Fade outgoing view down into the blackout veil.
  tl.to(veil, { opacity: 1, duration: FADE_OUT, ease: OUT_EASE }, 0)
    .to(outgoing, { scale: 0.985, duration: FADE_OUT, ease: OUT_EASE }, 0)
    .to(cue, { opacity: 0.85, y: 0, duration: FADE_OUT * 0.45, ease: 'power2.out' }, FADE_OUT * 0.55)
    // Swap views cleanly at the midpoint of the black hold.
    .call(() => swapView(nextIndex), null, FADE_OUT + HOLD * 0.5)
    // Lift the blackout veil to reveal the incoming view.
    .to(cue, { opacity: 0, y: -6, duration: FADE_IN * 0.35, ease: 'power2.in' }, FADE_OUT + HOLD)
    .fromTo(
      incoming,
      { scale: 1.015 },
      { scale: 1, duration: FADE_IN, ease: IN_EASE, immediateRender: false },
      FADE_OUT + HOLD
    )
    .to(veil, { opacity: 0, duration: FADE_IN, ease: IN_EASE }, FADE_OUT + HOLD);
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(Number(button.dataset.goto)));
});
