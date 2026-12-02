/**
 * Pulsing "New" product badge.
 *
 * Each new-arrival badge radiates two staggered concentric rings from the pill outline while its
 * ambient halo and core pill breathe in sync. Badges are offset in phase so cards across a shelf
 * feel alive without blinking in lockstep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.9; // seconds per full pulse cycle
const RING_SCALE_X = 1.85; // horizontal expansion of the pill ring
const RING_SCALE_Y = 2.95; // vertical expansion of the pill ring
const RING_DELAY = 0.48; // seconds between the primary and secondary wave
const HALO_SCALE = 1.6; // peak scale of the radial glow behind the badge
const PHASE_STAGGER = 0.48; // phase offset between badges on different cards
// ---------------------------------------------------------------------------------------------

const badges = [...document.querySelectorAll('[data-pulse-badge]')];

badges.forEach((badge, index) => {
  const ringA = badge.querySelector('[data-ring-a]');
  const ringB = badge.querySelector('[data-ring-b]');
  const halo = badge.querySelector('[data-halo]');
  const pill = badge.querySelector('[data-pill]');
  const dot = badge.querySelector('[data-dot]');

  gsap.set([ringA, ringB], { scaleX: 1, scaleY: 1, opacity: 0 });
  gsap.set(halo, { scale: 0.72, opacity: 0.28 });

  const tl = gsap.timeline({ repeat: -1 });

  tl.fromTo(
    ringA,
    { scaleX: 1, scaleY: 1, opacity: 0.92 },
    { scaleX: RING_SCALE_X, scaleY: RING_SCALE_Y, opacity: 0, duration: PULSE_DURATION * 0.76, ease: 'power2.out', immediateRender: false },
    0
  )
    .fromTo(
      ringB,
      { scaleX: 1, scaleY: 1, opacity: 0.72 },
      { scaleX: RING_SCALE_X * 1.12, scaleY: RING_SCALE_Y * 1.12, opacity: 0, duration: PULSE_DURATION * 0.72, ease: 'power2.out', immediateRender: false },
      RING_DELAY
    )
    .to(halo, { scale: HALO_SCALE, opacity: 0.88, duration: PULSE_DURATION * 0.42, ease: 'sine.out' }, 0)
    .to(halo, { scale: 0.72, opacity: 0.25, duration: PULSE_DURATION * 0.58, ease: 'sine.inOut' }, PULSE_DURATION * 0.42)
    .to(pill, { scale: 1.055, duration: PULSE_DURATION * 0.34, ease: 'sine.out' }, 0)
    .to(pill, { scale: 1, duration: PULSE_DURATION * 0.66, ease: 'sine.inOut' }, PULSE_DURATION * 0.34)
    .to(dot, { scale: 1.35, opacity: 0.55, duration: PULSE_DURATION * 0.35, ease: 'sine.out' }, 0)
    .to(dot, { scale: 1, opacity: 1, duration: PULSE_DURATION * 0.65, ease: 'sine.inOut' }, PULSE_DURATION * 0.35);

  tl.progress((index * PHASE_STAGGER) % 1);
});
