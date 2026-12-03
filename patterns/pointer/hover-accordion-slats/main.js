/**
 * Hover Accordion Slats: seven vertical editorial slats expand smoothly to feature
 * whichever column the pointer crosses while compressing the six neighboring slats.
 * Active slat selection maps from nominal horizontal column divisions so rapid
 * sweeps across the viewport never stutter as slats resize under the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ACTIVE_FLEX = 3.4; // flex-grow share of the expanded slat
const INACTIVE_FLEX = 0.72; // flex-grow share of each compressed neighbor
const REST_FLEX = 1; // resting equal share when the pointer is outside the stage
const DURATION = 0.65; // seconds for slats to expand and compress
const EASE = 'power3.out'; // easing curve for the accordion transition
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const slats = [...document.querySelectorAll('[data-slat]')].map((el) => ({
  el,
  bg: el.querySelector('.slat-bg'),
  rail: el.querySelector('.slat-rail'),
  body: el.querySelector('.slat-body'),
  tag: el.querySelector('.slat-tag'),
  accent: el.querySelector('.slat-accent'),
}));

let activeIndex = -1;

function setActive(nextIndex) {
  if (nextIndex === activeIndex) return;
  activeIndex = nextIndex;

  slats.forEach((slat, index) => {
    const isActive = index === activeIndex;
    const isRest = activeIndex === -1;

    gsap.to(slat.el, {
      flexGrow: isRest ? REST_FLEX : isActive ? ACTIVE_FLEX : INACTIVE_FLEX,
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
    });

    gsap.to(slat.bg, {
      scale: isActive ? 1 : 1.08,
      filter: isActive
        ? 'saturate(1.05) brightness(0.88)'
        : isRest
          ? 'saturate(0.55) brightness(0.46)'
          : 'saturate(0.35) brightness(0.34)',
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
    });

    gsap.to(slat.rail, {
      opacity: isActive ? 0 : isRest ? 0.84 : 0.56,
      duration: DURATION * 0.65,
      ease: 'power2.out',
      overwrite: 'auto',
    });

    gsap.to(slat.body, {
      opacity: isActive ? 1 : 0,
      y: isActive ? 0 : 18,
      duration: isActive ? DURATION * 0.85 : 0.25,
      delay: isActive ? 0.08 : 0,
      ease: EASE,
      overwrite: 'auto',
    });

    gsap.to(slat.tag, {
      opacity: isActive ? 1 : 0,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });

    gsap.to(slat.accent, {
      scaleX: isActive ? 1 : 0,
      duration: DURATION * 0.85,
      ease: EASE,
      overwrite: 'auto',
    });
  });
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(0.9999, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const index = Math.floor(nx * slats.length);
  setActive(index);
});

stage.addEventListener('pointerleave', () => {
  setActive(-1);
});
