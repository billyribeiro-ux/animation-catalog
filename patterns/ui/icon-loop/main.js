/**
 * Icon morph loops: interlocking spinning gears, a ringing bell with trailing clapper
 * and sound waves, and an orbital sync loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GEAR_DURATION = 4.2; // seconds for one full rotation of the primary gear
const GEAR_RATIO = 1.6; // speed multiplier for the smaller interlocking gear
const BELL_SWING = 18; // degrees the bell tilts to each side
const BELL_CYCLE = 1.1; // seconds per ringing burst
const SYNC_DURATION = 1.6; // seconds per half-turn of the sync arrows
// ---------------------------------------------------------------------------------------------

// 1. Interlocking gears
gsap.to('[data-gear-main]', {
  rotation: 360,
  svgOrigin: '50 56',
  duration: GEAR_DURATION,
  ease: 'none',
  repeat: -1,
});

gsap.to('[data-gear-sub]', {
  rotation: -360,
  svgOrigin: '88 86',
  duration: GEAR_DURATION / GEAR_RATIO,
  ease: 'none',
  repeat: -1,
});

// 2. Ringing bell with trailing clapper and radiating waves
const bellTl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });
bellTl
  .to('[data-bell-body]', { rotation: BELL_SWING, svgOrigin: '60 24', duration: BELL_CYCLE * 0.16, ease: 'sine.inOut' }, 0)
  .to('[data-bell-body]', { rotation: -BELL_SWING, svgOrigin: '60 24', duration: BELL_CYCLE * 0.22, ease: 'sine.inOut' }, BELL_CYCLE * 0.16)
  .to('[data-bell-body]', { rotation: BELL_SWING * 0.65, svgOrigin: '60 24', duration: BELL_CYCLE * 0.2, ease: 'sine.inOut' }, BELL_CYCLE * 0.38)
  .to('[data-bell-body]', { rotation: -BELL_SWING * 0.35, svgOrigin: '60 24', duration: BELL_CYCLE * 0.18, ease: 'sine.inOut' }, BELL_CYCLE * 0.58)
  .to('[data-bell-body]', { rotation: 0, svgOrigin: '60 24', duration: BELL_CYCLE * 0.24, ease: 'sine.out' }, BELL_CYCLE * 0.76)
  .to('[data-bell-clapper]', { x: 6, duration: BELL_CYCLE * 0.18, ease: 'sine.inOut' }, 0.04)
  .to('[data-bell-clapper]', { x: -6, duration: BELL_CYCLE * 0.22, ease: 'sine.inOut' }, BELL_CYCLE * 0.22)
  .to('[data-bell-clapper]', { x: 0, duration: BELL_CYCLE * 0.3, ease: 'sine.out' }, BELL_CYCLE * 0.44)
  .fromTo(
    '[data-wave-l]',
    { opacity: 0, x: 4, scale: 0.85, svgOrigin: '24 60' },
    { opacity: 1, x: -4, scale: 1.12, duration: BELL_CYCLE * 0.35, ease: 'power2.out', immediateRender: false },
    0.05
  )
  .to('[data-wave-l]', { opacity: 0, x: -8, duration: BELL_CYCLE * 0.35, ease: 'power2.in' }, BELL_CYCLE * 0.4)
  .fromTo(
    '[data-wave-r]',
    { opacity: 0, x: -4, scale: 0.85, svgOrigin: '96 60' },
    { opacity: 1, x: 4, scale: 1.12, duration: BELL_CYCLE * 0.35, ease: 'power2.out', immediateRender: false },
    0.05
  )
  .to('[data-wave-r]', { opacity: 0, x: 8, duration: BELL_CYCLE * 0.35, ease: 'power2.in' }, BELL_CYCLE * 0.4);

// 3. Orbital sync arrows + pulsing core
gsap.to('[data-sync-ring]', {
  rotation: 180,
  svgOrigin: '60 60',
  duration: SYNC_DURATION,
  ease: 'power2.inOut',
  repeat: -1,
});

gsap.to('[data-sync-core]', {
  scale: 1.32,
  svgOrigin: '60 60',
  duration: SYNC_DURATION * 0.5,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});
