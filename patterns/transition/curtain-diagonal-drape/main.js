/**
 * Curtain diagonal drape: a wide angled matte drape with a crisp leading accent stripe sweeps
 * from top-left to bottom-right, revealing the incoming view cleanly behind its trailing edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the diagonal drape to cross the viewport
const EASE = 'power2.inOut'; // pacing curve for the sweep
const SKEW = 30; // horizontal offset in viewport % between top and bottom of the diagonal edge
const DRAPE_WIDTH = 34; // width of the matte drape band in viewport %
const STRIPE_WIDTH = 4.5; // width of the crisp leading accent stripe in viewport %
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const drape = document.querySelector('[data-drape]');
const stripe = document.querySelector('[data-stripe]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function bandPolygon(leftTop, rightTop) {
  const leftBottom = leftTop - SKEW;
  const rightBottom = rightTop - SKEW;
  return `polygon(${leftTop}% 0%, ${rightTop}% 0%, ${rightBottom}% 100%, ${leftBottom}% 100%)`;
}

function applySweep(incoming, progress) {
  const start = -2;
  const end = 100 + SKEW + DRAPE_WIDTH + 4;
  const lead = start + progress * (end - start);
  const stripeBack = lead - STRIPE_WIDTH;
  const trail = lead - DRAPE_WIDTH;

  stripe.style.clipPath = bandPolygon(stripeBack, lead);
  drape.style.clipPath = bandPolygon(trail, stripeBack);
  incoming.style.clipPath = `polygon(-100% 0%, ${trail}% 0%, ${trail - SKEW}% 100%, -100% 100%)`;
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;
  const outgoing = views[currentIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-current');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-current');
    incoming.setAttribute('aria-hidden', 'false');
    currentIndex = nextIndex;
    return;
  }

  busy = true;
  incoming.classList.add('is-incoming');
  incoming.setAttribute('aria-hidden', 'false');
  drape.style.visibility = 'visible';
  stripe.style.visibility = 'visible';

  const state = { progress: 0 };
  applySweep(incoming, 0);

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      applySweep(incoming, state.progress);
    },
    onComplete() {
      outgoing.classList.remove('is-current');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      incoming.style.clipPath = '';
      drape.style.visibility = 'hidden';
      stripe.style.visibility = 'hidden';
      currentIndex = nextIndex;
      busy = false;
    },
  });
}

trigger.addEventListener('click', swap);
