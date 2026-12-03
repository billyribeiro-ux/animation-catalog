/**
 * Blur-fade page transition: the outgoing view softens into optical defocus while fading out,
 * and the incoming view emerges blurred and racks cleanly into razor sharpness.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.55; // seconds for the outgoing view to blur out and fade away
const IN_DELAY = 0.35; // seconds before the incoming view begins emerging and sharpening
const IN_FADE_DURATION = 1.25; // seconds for the incoming view opacity to crossfade in
const SHARPEN_DURATION = 2.15; // seconds for the incoming view blur to rack into crisp focus
const OUT_BLUR = 16; // max Gaussian blur radius (px) applied to the outgoing page
const IN_BLUR = 18; // starting Gaussian blur radius (px) on the incoming page
const DRIFT_SCALE = 1.035; // subtle breathing scale paired with the defocus rack
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeIndex = 0;
let busy = false;

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;

  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  if (reduced) {
    outgoing.classList.remove('is-active');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    gsap.set(outgoing, { visibility: 'hidden', opacity: 0, filter: 'none', scale: 1 });
    gsap.set(incoming, { visibility: 'visible', opacity: 1, filter: 'none', scale: 1 });
    activeIndex = nextIndex;
    return;
  }

  busy = true;

  gsap.set(outgoing, {
    zIndex: 1,
    visibility: 'visible',
    pointerEvents: 'none',
    opacity: 1,
    scale: 1,
    filter: 'blur(0px)',
  });
  gsap.set(incoming, {
    zIndex: 2,
    visibility: 'visible',
    pointerEvents: 'none',
    opacity: 0,
    scale: DRIFT_SCALE,
    filter: `blur(${IN_BLUR}px)`,
  });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      outgoing.setAttribute('aria-hidden', 'true');
      incoming.classList.add('is-active');
      incoming.setAttribute('aria-hidden', 'false');
      gsap.set(outgoing, { visibility: 'hidden', opacity: 0, filter: 'none', scale: 1, zIndex: 0 });
      gsap.set(incoming, { pointerEvents: 'auto', opacity: 1, filter: 'none', scale: 1, zIndex: 1 });
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(
    outgoing,
    {
      opacity: 0,
      scale: DRIFT_SCALE,
      filter: `blur(${OUT_BLUR}px)`,
      duration: OUT_DURATION,
      ease: 'power2.inOut',
    },
    0
  )
    .to(
      incoming,
      {
        opacity: 1,
        scale: 1,
        duration: IN_FADE_DURATION,
        ease: 'power2.out',
      },
      IN_DELAY
    )
    .to(
      incoming,
      {
        filter: 'blur(0px)',
        duration: SHARPEN_DURATION,
        ease: 'power1.in',
      },
      IN_DELAY
    );
}

document.querySelectorAll('[data-goto]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(Number(button.dataset.goto)));
});
