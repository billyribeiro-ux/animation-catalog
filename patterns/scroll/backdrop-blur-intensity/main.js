/**
 * Scroll-driven header backdrop blur and tint intensity.
 *
 * The fixed header remains completely transparent at the top of the hero. Once content scrolls
 * beneath it, a scrubbed ScrollTrigger ramps blur radius, backdrop saturation, frosted tint
 * alpha, border shadow, and foreground ink contrast smoothly up to full optical frost.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_BLUR = 28; // maximum backdrop-filter blur in px
const MAX_TINT = 0.62; // maximum frosted ivory tint alpha (0..1)
const MAX_SATURATE = 195; // maximum backdrop saturation percentage
const SCRUB = 0.35; // seconds the frost lags behind scroll
const OFFSET_START = 36; // px of initial scroll before the frost begins building
// ---------------------------------------------------------------------------------------------

const header = document.querySelector('[data-header]');
const inkInterp = gsap.utils.interpolate('#f7f4ee', '#161513');
const ctaBgInterp = gsap.utils.interpolate('rgba(247, 244, 238, 0.18)', 'rgba(22, 21, 19, 0.92)');
const ctaInkInterp = gsap.utils.interpolate('#f7f4ee', '#f6f3ec');

const state = { t: 0 };

function applyFrost() {
  const t = gsap.utils.clamp(0, 1, state.t);
  const eased = Math.pow(t, 0.85);

  header.style.setProperty('--blur', `${(eased * MAX_BLUR).toFixed(2)}px`);
  header.style.setProperty('--sat', `${(100 + eased * (MAX_SATURATE - 100)).toFixed(1)}%`);
  header.style.setProperty('--tint', (eased * MAX_TINT).toFixed(3));
  header.style.setProperty('--border', (eased * 0.14).toFixed(3));
  header.style.setProperty('--shadow', (eased * 0.09).toFixed(3));
  header.style.setProperty('--cta-ring', ((1 - eased) * 0.34).toFixed(3));

  // Switch typography ink smoothly once frosted glass begins building underneath.
  const inkPhase = gsap.utils.clamp(0, 1, (t - 0.12) / 0.45);
  header.style.setProperty('--header-ink', inkInterp(inkPhase));
  header.style.setProperty('--cta-bg', ctaBgInterp(inkPhase));
  header.style.setProperty('--cta-ink', ctaInkInterp(inkPhase));
}

applyFrost();

gsap.to(state, {
  t: 1,
  ease: 'none',
  onUpdate: applyFrost,
  scrollTrigger: {
    trigger: document.body,
    start: `top+=${OFFSET_START} top`,
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
  applyFrost();
});
