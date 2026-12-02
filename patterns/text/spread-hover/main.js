/**
 * Spread hover: the headline is split into characters once, after the fonts are ready. On
 * hover every character is pushed away from the centre of the line by a share of its own
 * distance from that centre, so the word dilates evenly; the variable weight eases down at
 * the same time and everything returns on leave.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SPREAD = 0.34; // px of travel per px of distance from the headline's centre
const FIRST_PHASE = 0.72; // share of the full spread reached in the quick phase
const QUICK = 0.5; // seconds for the quick phase
const DRIFT = 1.6; // seconds of slow creep from the quick phase to the full spread
const REST_WEIGHT = 640; // variable weight at rest
const SPREAD_WEIGHT = 420; // variable weight while fully spread
const OUT = 0.7; // seconds to close back up
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-spread]').forEach((el) => {
    // One split per element; transforms are resolution independent, so no re-split is needed.
    const split = SplitText.create(el, { type: 'chars' });
    const chars = split.chars;

    let offsets = [];
    const measure = () => {
      const box = el.getBoundingClientRect();
      const centre = box.left + box.width / 2;
      offsets = chars.map((char) => {
        const r = char.getBoundingClientRect();
        return r.left + r.width / 2 - centre;
      });
    };
    measure();
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 150);
    });

    const open = () => {
      gsap.killTweensOf(chars);
      gsap.to(chars, { x: (i) => offsets[i] * SPREAD * FIRST_PHASE, duration: QUICK, ease: 'power3.out', overwrite: true });
      gsap.to(chars, { x: (i) => offsets[i] * SPREAD, duration: DRIFT, ease: 'none', delay: QUICK * 0.85 });
      gsap.to(el, { fontWeight: SPREAD_WEIGHT, duration: DRIFT, ease: 'power1.out', overwrite: true });
    };
    const close = () => {
      gsap.killTweensOf(chars);
      gsap.to(chars, { x: 0, duration: OUT, ease: 'power3.inOut', overwrite: true });
      gsap.to(el, { fontWeight: REST_WEIGHT, duration: OUT, ease: 'power2.inOut', overwrite: true });
    };

    el.addEventListener('mouseenter', open);
    el.addEventListener('mouseleave', close);
  });
});
