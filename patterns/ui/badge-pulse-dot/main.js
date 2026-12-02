/**
 * Badge pulse dot: each new-item badge pairs a gently breathing core dot with two staggered
 * sonar rings that expand outward and dissolve. Every beacon starts at its own phase offset
 * so adjacent unread rows feel alive rather than synchronized like a metronome.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.9; // seconds for one ring to expand and fade out
const RING_SCALE = 3.8; // final multiplier of the outer sonar ring
const RING_STAGGER = 0.45; // fraction of the cycle between the first and second ring
const CORE_SCALE = 1.2; // subtle breathing peak on the center dot
const RING_PEAK_OPACITY = 0.78; // starting opacity of each expanding wave
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const beacons = [...document.querySelectorAll('[data-pulse]')];
const unreadCounter = document.querySelector('[data-unread-count]');
const controllers = new Map();

function animateBeacon(beacon) {
  const rings = [...beacon.querySelectorAll('.pulse-ring')];
  const core = beacon.querySelector('.pulse-core');
  const phase = Number(beacon.dataset.phase || 0);
  const tweens = [];

  if (reduced) {
    gsap.set(rings, { scale: 1.9, opacity: 0.25 });
    return tweens;
  }

  rings.forEach((ring, index) => {
    const startPhase = (phase + index * RING_STAGGER) % 1;
    const tween = gsap.fromTo(
      ring,
      { scale: 1, opacity: RING_PEAK_OPACITY },
      {
        scale: RING_SCALE,
        opacity: 0,
        duration: PULSE_DURATION,
        ease: 'power2.out',
        repeat: -1,
      },
    );
    tween.progress(startPhase);
    tweens.push(tween);
  });

  if (core) {
    const coreTween = gsap.fromTo(
      core,
      { scale: 1 },
      {
        scale: CORE_SCALE,
        duration: PULSE_DURATION * 0.5,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
      },
    );
    coreTween.progress(phase);
    tweens.push(coreTween);
  }

  return tweens;
}

beacons.forEach((beacon) => {
  controllers.set(beacon, animateBeacon(beacon));
});

// Clicking an unread notification row dismisses its pulsing beacon gracefully.
const items = [...document.querySelectorAll('[data-item]')];
items.forEach((item) => {
  item.addEventListener('click', () => {
    if (item.classList.contains('is-read')) return;
    item.classList.add('is-read');
    const beacon = item.querySelector('[data-pulse]');
    if (beacon) {
      (controllers.get(beacon) || []).forEach((tween) => tween.kill());
      gsap.to(beacon.querySelectorAll('.pulse-ring'), { opacity: 0, scale: 1, duration: 0.35, ease: 'power2.out' });
      gsap.to(beacon.querySelector('.pulse-core'), {
        scale: 0.7,
        backgroundColor: '#d6d1c6',
        boxShadow: 'none',
        duration: 0.35,
        ease: 'power2.out',
      });
    }
    const remaining = items.filter((row) => !row.classList.contains('is-read')).length + 1;
    if (unreadCounter) unreadCounter.textContent = `${remaining} new`;
  });
});
