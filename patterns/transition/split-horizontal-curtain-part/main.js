/**
 * Split horizontal curtain part transition.
 * Two 50vh curtain halves mirror the outgoing view and glide smoothly apart (up and down) to
 * reveal a centered incoming view that gently scales into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.15; // seconds for the curtains to part or close
const UNDERLAY_SCALE = 0.92; // starting scale of the centered incoming view
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const topHalf = document.querySelector('[data-top]');
const bottomHalf = document.querySelector('[data-bottom]');
const underlay = document.querySelector('[data-underlay]');
const trigger = document.querySelector('[data-trigger]');

let open = false;
let busy = false;

gsap.set(underlay, { scale: UNDERLAY_SCALE });

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;

  const tl = gsap.timeline({
    onComplete() {
      trigger.textContent = open ? 'Close Curtain' : 'Part Curtain';
      busy = false;
    },
  });

  if (open) {
    tl.to(topHalf, { yPercent: -100, duration: DURATION, ease: EASE }, 0)
      .to(bottomHalf, { yPercent: 100, duration: DURATION, ease: EASE }, 0)
      .to(underlay, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);
  } else {
    tl.to(topHalf, { yPercent: 0, duration: DURATION, ease: EASE }, 0)
      .to(bottomHalf, { yPercent: 0, duration: DURATION, ease: EASE }, 0)
      .to(underlay, { scale: UNDERLAY_SCALE, duration: DURATION, ease: EASE }, 0);
  }
}

trigger.addEventListener('click', toggle);
