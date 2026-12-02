/**
 * Light sweep transition.
 *
 * A slanted volumetric band of incandescent light sweeps across the viewport while a matching
 * slanted clip-path unveils the incoming view right along the luminous core, paired with a
 * gentle horizontal parallax settle on the incoming copy.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.66; // seconds for the light band to cross the full viewport
const SLANT_PCT = 14; // horizontal percentage slant between top and bottom of the light beam
const BEAM_ANGLE = 9.5; // degrees rotation of the beam to match the slanted wipe
const EASE = 'power1.in'; // luminous cruise through the center, brisk exit off the far edge
const PARALLAX_X = 36; // px incoming copy drifts forward as the beam uncovers it
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const beam = document.querySelector('[data-beam]');

let current = 0;
let busy = false;

function slantedClip(progress, reverse) {
  const x = reverse ? 116 - progress * 132 : -16 + progress * 132;
  const topX = Math.max(0, Math.min(100, x + SLANT_PCT * 0.5));
  const botX = Math.max(0, Math.min(100, x - SLANT_PCT * 0.5));
  if (!reverse) {
    return `polygon(0% 0%, ${topX.toFixed(2)}% 0%, ${botX.toFixed(2)}% 100%, 0% 100%)`;
  }
  return `polygon(${topX.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${botX.toFixed(2)}% 100%)`;
}

function goTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const reverse = nextIndex < current;
  const fromView = views[current];
  const toView = views[nextIndex];
  const toCopy = toView.querySelector('[data-copy]');

  toView.classList.add('is-entering');
  toView.style.clipPath = slantedClip(0, reverse);

  const sweep = { progress: 0 };
  const vw = window.innerWidth;
  const startX = (reverse ? 1.16 : -0.16) * vw;
  const endX = (reverse ? -0.16 : 1.16) * vw;

  gsap.set(beam, {
    xPercent: -50,
    x: startX,
    rotation: BEAM_ANGLE,
    opacity: 0,
    scaleX: 0.85,
  });

  gsap.set(toCopy, { x: reverse ? PARALLAX_X : -PARALLAX_X, opacity: 0.35 });

  const tl = gsap.timeline({
    onComplete() {
      fromView.classList.remove('is-active');
      toView.classList.remove('is-entering');
      toView.classList.add('is-active');
      toView.style.clipPath = '';
      gsap.set(beam, { opacity: 0 });
      gsap.set(toCopy, { clearProps: 'transform,opacity' });
      current = nextIndex;
      busy = false;
    },
  });

  tl.to(beam, { x: endX, duration: DURATION, ease: EASE }, 0);
  tl.to(
    sweep,
    {
      progress: 1,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        toView.style.clipPath = slantedClip(sweep.progress, reverse);
      },
    },
    0
  );

  tl.to(beam, { opacity: 1, scaleX: 1.12, duration: DURATION * 0.18, ease: 'power2.out' }, 0);
  tl.to(beam, { opacity: 0, scaleX: 0.82, duration: DURATION * 0.14, ease: 'power2.in' }, DURATION * 0.86);

  tl.to(
    toCopy,
    { x: 0, opacity: 1, duration: DURATION * 0.48, ease: 'power2.out' },
    DURATION * 0.4
  );
}

document.querySelector('[data-trigger]').addEventListener('click', () => goTo(1));
document.querySelector('[data-trigger-back]').addEventListener('click', () => goTo(0));
