/**
 * Pause-on-hover marquee. The loop is a single repeating tween; hovering the band tweens its
 * timeScale toward 0 with a long ease-out, so the type glides to a stop instead of freezing,
 * and leaving tweens timeScale back to 1. The state chip mirrors what the band is doing, and
 * the deceleration is slow enough that the strip is still creeping half a second later.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SECONDS_PER_LOOP = 24; // seconds per group width at full speed
const PAUSE_TIME = 2.2;      // seconds to glide to a stop after the pointer enters
const RESUME_TIME = 1.0;     // seconds to build back to full speed after it leaves
// ---------------------------------------------------------------------------------------------

const band = document.querySelector('[data-band]');
const track = document.querySelector('[data-track]');
const state = document.querySelector('[data-state]');

const loop = gsap.fromTo(track, { xPercent: 0 }, { xPercent: -50, duration: SECONDS_PER_LOOP, ease: 'none', repeat: -1 });

band.addEventListener('pointerenter', () => {
  state.textContent = 'paused';
  band.classList.add('is-held');
  gsap.to(loop, { timeScale: 0, duration: PAUSE_TIME, ease: 'power3.out', overwrite: true });
});

band.addEventListener('pointerleave', () => {
  state.textContent = 'running';
  band.classList.remove('is-held');
  gsap.to(loop, { timeScale: 1, duration: RESUME_TIME, ease: 'power2.inOut', overwrite: true });
});
