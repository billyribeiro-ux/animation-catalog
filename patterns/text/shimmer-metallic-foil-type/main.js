/**
 * Shimmer metallic foil type: a crisp diagonal specular light sheen glides continuously across
 * brushed-gold display typography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 2.4; // seconds for one specular sheen pass across the headline
// ---------------------------------------------------------------------------------------------

const foil = document.querySelector('[data-foil]');

gsap.ticker.add((time) => {
  const progress = (time % SWEEP_DURATION) / SWEEP_DURATION;
  const pos = (1 - progress) * 100;
  foil.style.backgroundPosition = `${pos.toFixed(2)}% 50%`;
});
