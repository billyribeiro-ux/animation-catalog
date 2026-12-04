/**
 * Popular-tier perimeter beam. An oversized square carrying a conic gradient spins forever
 * behind the inner panel of the highlighted pricing card, so the luminous head travels the
 * 1.5px ring around the card. GSAP owns the rotation; the halo is a static box-shadow, so
 * nothing expensive runs per frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_SECONDS = 3.5; // seconds per full lap of the perimeter
// ---------------------------------------------------------------------------------------------

const beam = document.querySelector('[data-beam]');

gsap.set(beam, { xPercent: -50, yPercent: -50 });
gsap.to(beam, { rotation: 360, duration: BEAM_SECONDS, ease: 'none', repeat: -1 });
