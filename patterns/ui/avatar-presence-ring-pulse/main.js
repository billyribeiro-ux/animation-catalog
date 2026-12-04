/**
 * Avatar presence: a conic-gradient story ring turns continuously around the avatar while
 * the online dot emits soft ripple rings, and the small teammate avatars carry their own
 * slower rings, some turning the other way. Everything is an ambient loop on a clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_FALLBACK_TURN = 7; // seconds per full turn when a ring has no data-turn
const RIPPLE_PERIOD = 2.4; // seconds each ripple takes to expand and fade
const RIPPLE_SCALE = 2.1; // how far a ripple grows, relative to its start
const LIVE_PULSE = 1.6; // seconds per pulse of the header live dot
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-ring]').forEach((ring) => {
  const turn = Number(ring.dataset.turn) || RING_FALLBACK_TURN;
  const dir = Number(ring.dataset.dir || 1);
  if (reduced) return;
  gsap.to(ring, { rotation: 360 * dir, duration: turn, ease: 'none', repeat: -1 });
});

const ripples = [...document.querySelectorAll('[data-ripple]')];
if (reduced || ripples.length === 0) {
  ripples.forEach((ripple) => {
    ripple.style.display = 'none';
  });
} else {
  ripples.forEach((ripple, index) => {
    gsap.fromTo(
      ripple,
      { scale: 0.5, autoAlpha: 0.9 },
      {
        scale: RIPPLE_SCALE,
        autoAlpha: 0,
        duration: RIPPLE_PERIOD,
        ease: 'power1.out',
        repeat: -1,
        delay: (RIPPLE_PERIOD / ripples.length) * index,
      }
    );
  });
}

if (!reduced) {
  gsap.to('[data-live-dot]', {
    opacity: 0.35,
    scale: 0.8,
    duration: LIVE_PULSE / 2,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
    transformOrigin: '50% 50%',
  });
}
