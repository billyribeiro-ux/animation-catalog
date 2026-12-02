/**
 * Pulse ring loader: a thick ring swells and relaxes on a slow beat while a halo leaves it on
 * every beat, travelling outward and fading, like a sonar ping or a heartbeat.
 *
 * The swell is a scale on the ring and its soft glow; the halo is the same circle released on a
 * longer tween. Two halos are half a beat apart, so one is always on its way out.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAT = 1.1; // seconds of one pulse: swell, then relax
const SWELL = 1.07; // how far the ring swells at the top of a beat
const THICK = 9; // stroke width at the top of a beat, from 5 at rest
const HALO_LIFE = 2.2; // seconds for a halo to leave the ring and fade out
const HALO_REACH = 1.6; // how far a halo travels, as a multiple of the ring's size
const CAP = 100; // percent the readout reaches when the payment settles
const CREEP = 16; // seconds the readout takes to get there
// ---------------------------------------------------------------------------------------------

const core = document.querySelector('[data-core]');
const glow = document.querySelector('[data-glow]');
const halos = gsap.utils.toArray('[data-halo]');
const readout = document.querySelector('[data-readout]');
const CENTRE = '50% 50%';

gsap.to([core, glow], { scale: SWELL, duration: BEAT / 2, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: CENTRE });
gsap.to(core, { strokeWidth: THICK, duration: BEAT / 2, ease: 'sine.inOut', yoyo: true, repeat: -1 });

halos.forEach((halo, index) => {
  gsap
    .fromTo(
      halo,
      { scale: 0.92, opacity: 0.85 },
      { scale: HALO_REACH, opacity: 0, duration: HALO_LIFE, ease: 'power2.out', repeat: -1, transformOrigin: CENTRE, paused: true },
    )
    .progress(index / halos.length)
    .play();
});

const progress = { value: 58 };
gsap.to(progress, {
  value: CAP,
  duration: CREEP,
  ease: 'none',
  onUpdate: () => (readout.textContent = Math.round(progress.value)),
});
