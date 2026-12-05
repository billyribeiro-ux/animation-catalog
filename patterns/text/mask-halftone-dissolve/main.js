/**
 * Halftone dissolve. A paper-coloured plate lies over the headline, perforated by one
 * halftone aperture per 56px cell (a repeating radial-gradient mask). The aperture radius
 * grows on one clock, so the plate dissolves cell by cell and leaves crisp type behind.
 * The whole mask-image string is rebuilt with literal radii every frame — no custom
 * properties inside the gradient, so the mask always re-rasterises.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILE = 56; // px cell of the halftone screen
const HOLE_START = 7; // aperture radius in px while the plate is closed
const HOLE_END = 44; // radius that covers a cell corner (28 * sqrt(2)) and clears the plate
const HOLD = 0.3; // seconds the closed plate sits before dissolving
const DISSOLVE = 0.85; // seconds the dissolve takes
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const overlay = document.querySelector('[data-overlay]');
const value = document.querySelector('[data-value]');
const rule = document.querySelector('[data-rule]');

const proxy = { v: HOLE_START };

const apply = () => {
  const r = proxy.v;
  const img = `radial-gradient(circle ${r.toFixed(2)}px at 50% 50%, transparent ${(r - 1.5).toFixed(2)}px, #000 ${r.toFixed(2)}px)`;
  overlay.style.webkitMaskImage = img;
  overlay.style.maskImage = img;
};
const readout = () => {
  const done = (proxy.v - HOLE_START) / (HOLE_END - HOLE_START);
  value.textContent = String(Math.round(done * 100)).padStart(3, '0');
};

if (reduced) {
  proxy.v = HOLE_END;
  apply();
  overlay.style.display = 'none';
  rule.style.transform = 'scaleX(1)';
  value.textContent = '100';
} else {
  apply();
  readout();

  const tl = gsap.timeline();
  tl.to(proxy, {
    v: HOLE_END,
    duration: DISSOLVE,
    ease: 'power1.inOut',
    onUpdate() {
      apply();
      readout();
    },
  }, HOLD);

  // A registration rule draws under the headline as the plate clears.
  tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power3.out' }, HOLD + DISSOLVE - 0.7);
  tl.add(() => {
    overlay.style.display = 'none';
  }, HOLD + DISSOLVE);

  // The issue stamp breathes forever, so the settled page still shows life.
  gsap.timeline({ repeat: -1, repeatDelay: 1.2, delay: HOLD + DISSOLVE + 0.3 })
    .to('[data-stamp]', { scale: 0.94, opacity: 0.6, duration: 0.66, ease: 'sine.inOut' })
    .to('[data-stamp]', { scale: 1, opacity: 0.85, duration: 0.66, ease: 'sine.inOut' });
}
