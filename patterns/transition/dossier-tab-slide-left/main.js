/**
 * Dossier tab slide-left: the incoming view sits just off the right edge with its vertical
 * archival index tab peeking into view, then glides leftward over the receding outgoing dossier
 * with a soft leading-edge drop shadow.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the tabbed dossier to glide across the viewport
const RECEDE_SHIFT = -11; // percentage the outgoing dossier shifts left as it recedes
const RECEDE_SCALE = 0.965; // subtle depth scale applied to the receding outgoing dossier
const VEIL_OPACITY = 0.28; // shadow veil darkening the outgoing dossier behind the gliding edge
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const dossiers = [...document.querySelectorAll('[data-dossier]')];
const tabs = [...document.querySelectorAll('[data-tab]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Pull File 02 · Alpine', 'Pull File 01 · Coastal'];

let current = 0;
let busy = false;

function stageRestingOrder(activeIndex) {
  const nextIndex = 1 - activeIndex;
  gsap.set(dossiers[activeIndex], { zIndex: 2, xPercent: 0, scale: 1 });
  gsap.set(dossiers[activeIndex].querySelector('[data-veil]'), { opacity: 0 });
  dossiers[activeIndex].classList.remove('is-gliding');

  gsap.set(dossiers[nextIndex], { zIndex: 4, xPercent: 100, scale: 1 });
  gsap.set(dossiers[nextIndex].querySelector('[data-veil]'), { opacity: 0 });
  dossiers[nextIndex].classList.add('is-gliding');
}

stageRestingOrder(0);

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = dossiers[current];
  const incoming = dossiers[next];
  const outgoingVeil = outgoing.querySelector('[data-veil]');

  gsap.set(outgoing, { zIndex: 2, xPercent: 0, scale: 1 });
  gsap.set(incoming, { zIndex: 5, xPercent: 100, scale: 1 });
  incoming.classList.add('is-gliding');

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-spruce', current === 1);
      stageRestingOrder(current);
      busy = false;
    },
  });

  tl.to(incoming, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    .to(outgoing, { xPercent: RECEDE_SHIFT, scale: RECEDE_SCALE, duration: DURATION, ease: EASE }, 0)
    .to(outgoingVeil, { opacity: VEIL_OPACITY, duration: DURATION * 0.85, ease: 'power1.out' }, 0);
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    if (index !== current) transitionTo(index);
  });
});
