/**
 * Soft page crossfade: outgoing and incoming views overlap in the same stack and dissolve
 * simultaneously with a gentle sine opacity blend.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the overlapping opacity crossfade
const IN_LAG = 0.08; // slight delay before the incoming view starts rising, preventing muddiness
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const tabs = [...document.querySelectorAll('.pager button')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function setTabs(index) {
  tabs.forEach((tab, i) => tab.classList.toggle('is-current', i === index));
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    gsap.set(outgoing, { opacity: 0, visibility: 'hidden' });
    gsap.set(incoming, { opacity: 1, visibility: 'visible' });
    activeIndex = nextIndex;
    setTabs(nextIndex);
    return;
  }

  busy = true;
  setTabs(nextIndex);

  gsap.set(outgoing, { zIndex: 1, pointerEvents: 'none', visibility: 'visible', opacity: 1 });
  gsap.set(incoming, { zIndex: 2, pointerEvents: 'none', visibility: 'visible', opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.add('is-active');
      incoming.setAttribute('aria-hidden', 'false');
      gsap.set(outgoing, { visibility: 'hidden', zIndex: 0 });
      gsap.set(incoming, { pointerEvents: 'auto', zIndex: 1 });
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(outgoing, { opacity: 0, duration: DURATION, ease: EASE }, 0).to(
    incoming,
    { opacity: 1, duration: DURATION - IN_LAG, ease: EASE },
    IN_LAG
  );
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(Number(button.dataset.goto)));
});
