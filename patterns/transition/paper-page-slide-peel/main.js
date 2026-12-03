/**
 * Paper page slide-peel transition. The outgoing sheet glides leftward with a gentle 3D
 * lift, a curved paper-curl highlight along its trailing edge, and a soft parabolic spine
 * shadow cast onto the incoming page as it brightens and settles underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the outgoing page to peel cleanly off the left edge
const LIFT_ROTATE_Y = -9; // subtle 3D Y-axis curl angle in degrees while sliding
const UNDER_SCALE = 0.965; // starting scale of the underlying page before settling to 1
const UNDER_SHADOW = 0.38; // initial darkness cast over the underlying page
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const pages = [...document.querySelectorAll('[data-page]')];
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

const LABELS = ['Turn to Chapter V', 'Return to Chapter IV'];

let current = 0;
let busy = false;

function resetResting(activeIndex) {
  const other = (activeIndex + 1) % pages.length;
  pages.forEach((p) => {
    gsap.set(p, { xPercent: 0, rotateY: 0, scale: 1 });
    gsap.set(p.querySelector('[data-sheen]'), { opacity: 0 });
    gsap.set(p.querySelector('[data-cast]'), { opacity: 0 });
    gsap.set(p.querySelector('[data-dim]'), { opacity: 0 });
  });
  pages[activeIndex].style.zIndex = '3';
  pages[other].style.zIndex = '1';
  labelEl.textContent = LABELS[activeIndex];
}

function peelPage() {
  if (busy) return;
  busy = true;

  const next = (current + 1) % pages.length;
  const outgoing = pages[current];
  const incoming = pages[next];

  const outSheen = outgoing.querySelector('[data-sheen]');
  const outCast = outgoing.querySelector('[data-cast]');
  const inDim = incoming.querySelector('[data-dim]');

  outgoing.style.zIndex = '4';
  incoming.style.zIndex = '2';

  gsap.set(incoming, { xPercent: 0, rotateY: 0, scale: UNDER_SCALE });
  gsap.set(inDim, { opacity: UNDER_SHADOW });

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      resetResting(current);
      busy = false;
    },
  });

  // Outgoing page slides left with curved spine shadow and paper-curl sheen
  tl.to(outgoing, { xPercent: -108, duration: DURATION, ease: EASE }, 0);
  tl.to(outgoing, { rotateY: LIFT_ROTATE_Y, duration: DURATION * 0.45, ease: 'sine.out' }, 0);
  tl.to(outgoing, { rotateY: 0, duration: DURATION * 0.55, ease: 'sine.in' }, DURATION * 0.45);
  tl.to([outSheen, outCast], { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0);
  tl.to([outSheen, outCast], { opacity: 0.25, duration: 0.4, ease: 'power1.in' }, DURATION - 0.4);

  // Underlying incoming page settles gently into focus
  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0.08);
  tl.to(inDim, { opacity: 0, duration: DURATION * 0.92, ease: 'power2.out' }, 0.08);
}

resetResting(current);
trigger.addEventListener('click', peelPage);
