/**
 * Avatar status pulse: each presence indicator radiates two staggered sonar rings outward
 * while its solid core performs a subtle heartbeat breath, communicating live activity.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.9; // seconds per full sonar wave cycle
const RING_STAGGER = 0.55; // seconds between the primary and echo sonar rings
const PULSE_SCALE = 3.6; // default outer scale multiplier for expanding rings
const RING_OPACITY = 0.72; // peak opacity when a ring leaves the status dot
const CORE_BEAT_SCALE = 1.18; // subtle heartbeat peak on the solid status core
// ---------------------------------------------------------------------------------------------

const beacons = [...document.querySelectorAll('[data-pulse-beacon]')];
const heroBeacon = beacons[0];
const heroStatusText = document.querySelector('[data-hero-status]');
const modeButtons = [...document.querySelectorAll('[data-mode]')];

function startBeacon(beacon) {
  const ringA = beacon.querySelector('[data-ring-a]');
  const ringB = beacon.querySelector('[data-ring-b]');
  const core = beacon.querySelector('[data-core]');
  const maxScale = Number(beacon.dataset.scale) || PULSE_SCALE;
  const phase = Number(beacon.dataset.phase) || 0;

  const tl = gsap.timeline({ repeat: -1 });

  // Primary expanding sonar ring
  tl.fromTo(
    ringA,
    { scale: 0.9, opacity: RING_OPACITY },
    { scale: maxScale, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out' },
    0
  );

  // Secondary staggered echo ring
  tl.fromTo(
    ringB,
    { scale: 0.9, opacity: RING_OPACITY * 0.75 },
    {
      scale: maxScale * 0.85,
      opacity: 0,
      duration: PULSE_DURATION - RING_STAGGER * 0.4,
      ease: 'power2.out',
      immediateRender: false,
    },
    RING_STAGGER
  );

  // Gentle heartbeat on the core dot
  tl.to(core, { scale: CORE_BEAT_SCALE, duration: 0.24, ease: 'power2.out' }, 0)
    .to(core, { scale: 1, duration: 0.55, ease: 'power2.inOut' }, 0.24);

  // Offset each avatar's cycle so the roster pulses organically out of phase
  tl.totalTime(phase);
  return tl;
}

beacons.forEach(startBeacon);

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    modeButtons.forEach((b) => b.classList.remove('is-selected'));
    btn.classList.add('is-selected');
    heroBeacon.style.setProperty('--tone', btn.dataset.mode);
    heroStatusText.textContent = btn.dataset.label;
  });
});
