/**
 * Hover button glow pulse.
 *
 * Entering the button blooms a soft radial halo and luminous rim, then drives a continuous
 * breathing pulse while the pointer remains over the control.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOOM_DURATION = 0.45; // seconds for the glow to bloom on pointer enter
const PULSE_DURATION = 0.72; // seconds for one half-cycle of the glow pulse
const HALO_MIN_SCALE = 1.05; // minimum scale of the outer halo during the pulse
const HALO_MAX_SCALE = 1.38; // maximum scale of the outer halo during the pulse
const RING_MAX_SCALE = 1.09; // maximum scale of the luminous rim during the pulse
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-glow-btn]');
const halo = document.querySelector('[data-halo]');
const ring = document.querySelector('[data-ring]');

let pulseTimeline = null;

function startPulse() {
  if (pulseTimeline) pulseTimeline.kill();

  gsap.to(button, {
    borderColor: 'rgba(255, 168, 120, 0.95)',
    boxShadow: '0 0 36px rgba(255, 107, 53, 0.55), 0 12px 32px rgba(0, 0, 0, 0.5)',
    duration: BLOOM_DURATION,
    ease: 'power2.out',
    overwrite: 'auto',
  });

  gsap.fromTo(
    halo,
    { opacity: 0.35, scale: 0.92 },
    { opacity: 0.95, scale: HALO_MAX_SCALE, duration: BLOOM_DURATION, ease: 'power2.out', overwrite: 'auto' }
  );

  gsap.fromTo(
    ring,
    { opacity: 0.3, scale: 0.98 },
    { opacity: 1, scale: RING_MAX_SCALE, duration: BLOOM_DURATION, ease: 'power2.out', overwrite: 'auto' }
  );

  pulseTimeline = gsap.timeline({ delay: BLOOM_DURATION, repeat: -1, yoyo: true });
  pulseTimeline
    .to(halo, { scale: HALO_MIN_SCALE, opacity: 0.48, duration: PULSE_DURATION, ease: 'sine.inOut' }, 0)
    .to(ring, { scale: 1.01, opacity: 0.5, duration: PULSE_DURATION, ease: 'sine.inOut' }, 0);
}

function stopPulse() {
  if (pulseTimeline) {
    pulseTimeline.kill();
    pulseTimeline = null;
  }

  gsap.to(button, {
    borderColor: 'rgba(255, 140, 90, 0.38)',
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
    duration: 0.4,
    ease: 'power2.out',
    overwrite: 'auto',
  });
  gsap.to([halo, ring], {
    opacity: 0,
    scale: 0.92,
    duration: 0.4,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}

button.addEventListener('pointerenter', startPulse);
button.addEventListener('pointerleave', stopPulse);
button.addEventListener('focus', startPulse);
button.addEventListener('blur', stopPulse);
