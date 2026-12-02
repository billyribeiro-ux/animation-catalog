/**
 * Light flash transition.
 *
 * Clicking triggers a multi-layered optical flash — a radial luminous bloom, a wide anamorphic
 * flare streak, and an expanding halo ring — that peaks over the view swap and decays cleanly
 * as the incoming view settles into crisp contrast.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.54; // seconds for the flash to surge to full intensity
const HOLD = 0.88; // seconds the luminous bloom and lens flare hold near peak across the swap
const DECAY = 0.44; // seconds for the flare and optical glow to dissipate cleanly
const VIEW_PUNCH = 1.035; // subtle scale kick on the views through the flash apex
const RING_SCALE = 2.2; // final scale of the expanding optical halo ring
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const bloom = document.querySelector('[data-bloom]');
const streak = document.querySelector('[data-streak]');
const ring = document.querySelector('[data-ring]');

let current = 0;
let busy = false;

function goTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const fromView = views[current];
  const toView = views[nextIndex];
  const swapAt = RISE + HOLD * 0.5;
  const decayStart = RISE + HOLD;

  gsap.set(bloom, { opacity: 0, scale: 0.65 });
  gsap.set(streak, { yPercent: -50, opacity: 0, scaleX: 0.25, scaleY: 0.35 });
  gsap.set(ring, { xPercent: -50, yPercent: -50, opacity: 0, scale: 0.32 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(fromView, { clearProps: 'transform' });
      gsap.set(toView, { clearProps: 'transform' });
      gsap.set([bloom, streak, ring], { opacity: 0 });
      current = nextIndex;
      busy = false;
    },
  });

  // 1. Surge into the luminous flash.
  tl.to(fromView, { scale: VIEW_PUNCH, duration: RISE, ease: 'power2.in' }, 0);
  tl.to(bloom, { opacity: 0.98, scale: 1.15, duration: RISE, ease: 'power2.in' }, 0);
  tl.to(streak, { opacity: 0.98, scaleX: 1.2, scaleY: 1.22, duration: RISE, ease: 'power2.in' }, 0.05);
  tl.to(ring, { opacity: 0.94, scale: 1.25, duration: RISE + HOLD * 0.6, ease: 'power1.out' }, 0.08);

  // 2. Swap views beneath the bright optical bloom.
  tl.call(
    () => {
      fromView.classList.remove('is-active');
      toView.classList.add('is-active');
      gsap.set(toView, { scale: VIEW_PUNCH });
    },
    null,
    swapAt
  );

  // 3. Crisp optical decay into the settled view.
  tl.to(toView, { scale: 1, duration: DECAY, ease: 'power2.out' }, decayStart);
  tl.to(bloom, { opacity: 0, scale: 1.34, duration: DECAY, ease: 'power2.in' }, decayStart);
  tl.to(streak, { opacity: 0, scaleX: 1.42, scaleY: 0.2, duration: DECAY * 0.9, ease: 'power2.in' }, decayStart);
  tl.to(ring, { opacity: 0, scale: RING_SCALE, duration: DECAY, ease: 'power2.in' }, decayStart - 0.04);
}

document.querySelector('[data-trigger]').addEventListener('click', () => goTo(1));
document.querySelector('[data-trigger-back]').addEventListener('click', () => goTo(0));
