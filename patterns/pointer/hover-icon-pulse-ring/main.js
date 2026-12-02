/**
 * Hover icon pulse ring: hovering a station node illuminates the icon core and launches a
 * staggered loop of concentric expanding pulse rings that fade out as they reach the orbit
 * edge, while the ripple field subtly shifts toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.8; // seconds for one ring to expand and fade out
const MAX_SCALE = 2.45; // final ring scale relative to the icon core
const CORE_BEAT = 1.07; // subtle scale throb on the icon medallion
const FIELD_DRIFT = 14; // px the ring origin shifts toward the pointer
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-pulse-card]').forEach((card) => {
  const rings = [...card.querySelectorAll('[data-ring]')];
  const field = card.querySelector('[data-ring-field]');
  const core = card.querySelector('[data-core]');
  const state = card.querySelector('[data-state]');
  const stagger = PULSE_DURATION / rings.length;

  const shiftX = gsap.quickTo(field, 'x', { duration: 0.5, ease: 'power3.out' });
  const shiftY = gsap.quickTo(field, 'y', { duration: 0.5, ease: 'power3.out' });

  const ringTweens = rings.map((ring, index) =>
    gsap.fromTo(
      ring,
      { scale: 0.88, opacity: 0.82 },
      {
        scale: MAX_SCALE,
        opacity: 0,
        duration: PULSE_DURATION,
        ease: 'power2.out',
        repeat: -1,
        delay: index * stagger,
        paused: true,
        immediateRender: false,
      }
    )
  );

  const coreTween = gsap.to(core, {
    scale: CORE_BEAT,
    duration: PULSE_DURATION / 3,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
    paused: true,
  });

  card.addEventListener('pointerenter', () => {
    card.classList.add('is-emitting');
    state.textContent = 'Emitting';
    ringTweens.forEach((tween) => tween.restart(true));
    coreTween.restart();
  });

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    shiftX(nx * FIELD_DRIFT * 2);
    shiftY(ny * FIELD_DRIFT * 2);
  });

  card.addEventListener('pointerleave', () => {
    card.classList.remove('is-emitting');
    state.textContent = 'Standby';
    ringTweens.forEach((tween) => tween.pause(0));
    coreTween.pause();
    gsap.to(rings, { opacity: 0, scale: 0.88, duration: 0.25, overwrite: 'auto' });
    gsap.to(core, { scale: 1, duration: 0.3, ease: 'power2.out' });
    shiftX(0);
    shiftY(0);
  });
});
