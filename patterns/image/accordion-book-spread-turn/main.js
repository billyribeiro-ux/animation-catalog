/**
 * Accordion Book Spread Turn.
 *
 * A centered photographic diptych hinges along its vertical spine in 3D perspective. Scroll
 * drives a single scrubbed timeline that rotates the right leaf 180 degrees onto the left side
 * while dynamically shading the turning leaf and casting a gutter shadow onto the next spread.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds of scroll smoothing on the page turn
const BOOK_TILT_X = 6; // subtle desk-angle pitch in degrees while turning
const SPREAD_TITLES = [
  'Spread 01 — Chromatic Arcs & Vaults',
  'Spread 02 — Acoustic Grid & Dunes',
];
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const leaf = document.querySelector('[data-leaf]');
const frontShade = document.querySelector('[data-front-shade]');
const backShade = document.querySelector('[data-back-shade]');
const underShadow = document.querySelector('[data-under-shadow]');
const angleEl = document.querySelector('[data-angle]');
const fillEl = document.querySelector('[data-fill]');
const metaEl = document.querySelector('[data-spread-meta]');
const titleEl = document.querySelector('[data-spread-title]');

gsap.set(leaf, { rotateY: 0 });
gsap.set(book, { rotateX: 0 });
gsap.set([frontShade, backShade, underShadow], { opacity: 0 });

const state = { turn: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  turn: 1,
  duration: 1,
  ease: 'power1.inOut',
  onUpdate() {
    const t = state.turn;
    const deg = -180 * t;
    const sinArc = Math.sin(t * Math.PI);

    gsap.set(leaf, { rotateY: deg });
    gsap.set(book, { rotateX: BOOK_TILT_X * sinArc });
    gsap.set(frontShade, { opacity: Math.min(1, t * 2) * 0.72 * sinArc });
    gsap.set(backShade, { opacity: Math.min(1, (1 - t) * 2) * 0.65 * sinArc });
    gsap.set(underShadow, { opacity: (1 - t) * 0.85 * sinArc });

    angleEl.textContent = `${String(Math.round(Math.abs(deg))).padStart(3, '0')}°`;
    gsap.set(fillEl, { scaleX: t });

    const second = t >= 0.5;
    metaEl.textContent = second ? 'Spread II of II' : 'Spread I of II';
    titleEl.textContent = SPREAD_TITLES[second ? 1 : 0];
  },
}, 0);
