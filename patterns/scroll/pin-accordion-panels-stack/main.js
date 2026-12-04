/**
 * Pinned folding screen. Five portrait panels stand at their open positions but folded
 * -84deg around their left edges, so at rest they read as a stack of closed fan ribs. The
 * scroll scrubs one timeline that swings each panel open, left to right, one at a time,
 * lifting its shading as it arrives, until the screen stands as a continuous wall.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 84; // degrees each panel folds back around its left edge
const STEP = 0.2; // timeline spacing between one panel's opening and the next
const UNFOLD = 0.16; // length of a single panel's opening move, on the 0–1 timeline
const SCRUB = 0.9; // seconds the screen lags behind the scroll
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const shades = [...document.querySelectorAll('[data-shade]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// The first panel stands open at scroll 0; the rest wait folded and shaded.
gsap.set(panels.slice(1), { rotationY: -FOLD });
gsap.set(shades.slice(1), { opacity: 0.92 });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      fill.style.transform = `scaleX(${self.progress.toFixed(4)})`;
    },
  },
});

// The intro caption yields as the first panel swings.
tl.to('[data-intro]', { autoAlpha: 0, y: -14, duration: 0.08, ease: 'power2.in' }, 0.01);

// Panels open one by one, left to right, each lifting its own shade as it arrives.
for (let i = 1; i < panels.length; i++) {
  const at = STEP * i - UNFOLD;
  tl.to(panels[i], { rotationY: 0, duration: UNFOLD, ease: 'power2.inOut' }, at).to(
    shades[i],
    { opacity: 0, duration: UNFOLD, ease: 'power2.out' },
    at,
  );
}

// A closing line lands once the wall stands complete.
tl.fromTo(
  '[data-close]',
  { autoAlpha: 0, y: 14 },
  { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
  0.86,
);
