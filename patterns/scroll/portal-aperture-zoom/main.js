/**
 * Portal Aperture Zoom: a centered vertical hexagon aperture expands smoothly across scroll
 * from a compact architectural iris until its apothem exceeds half the viewport diagonal,
 * cleanly unveiling the inner full-bleed landscape and typography.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the aperture zoom lags behind scroll
const START_RADIUS_RATIO = 0.27; // initial hexagon radius as fraction of min(width, height)
const ROTATION_TWIST = 18; // subtle degrees the hexagon turns while expanding
const BG_START_SCALE = 1.24; // initial zoom of inner artwork before settling to 1.0
// ---------------------------------------------------------------------------------------------

const portalEl = document.querySelector('[data-portal]');
const bgEl = document.querySelector('[data-bg]');
const innerCopy = document.querySelector('[data-inner-copy]');
const wordLeft = document.querySelector('[data-word-left]');
const wordRight = document.querySelector('[data-word-right]');
const polyLine = document.querySelector('[data-poly-line]');
const polyGlow = document.querySelector('[data-poly-glow]');
const scaleReadout = document.querySelector('[data-scale-readout]');
const pctEl = document.querySelector('[data-pct]');

const zoom = { progress: 0 };

function render(p) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const minR = Math.min(w, h) * START_RADIUS_RATIO;
  // Hexagon apothem is r * cos(30 deg) = r * 0.866; divide half-diagonal by 0.866 so edges clear all corners
  const maxR = (Math.hypot(w * 0.5, h * 0.5) / 0.866) * 1.06;

  // Exponential-feel expansion curve for natural optical zoom
  const eased = Math.pow(p, 1.55);
  const radius = minR + (maxR - minR) * eased;
  const twistRad = ((ROTATION_TWIST * p - 90) * Math.PI) / 180; // -90 deg puts vertices vertically at top & bottom

  const cssPoints = [];
  const svgPoints = [];
  for (let i = 0; i < 6; i++) {
    const angle = twistRad + (i * Math.PI) / 3;
    const px = w * 0.5 + Math.cos(angle) * radius;
    const py = h * 0.5 + Math.sin(angle) * radius;
    const xPct = (px / w) * 100;
    const yPct = (py / h) * 100;
    cssPoints.push(`${xPct.toFixed(2)}% ${yPct.toFixed(2)}%`);
    svgPoints.push(`${xPct.toFixed(2)},${yPct.toFixed(2)}`);
  }

  portalEl.style.clipPath = `polygon(${cssPoints.join(', ')})`;
  const svgStr = svgPoints.join(' ');
  polyLine.setAttribute('points', svgStr);
  polyGlow.setAttribute('points', svgStr);

  // Fade border smoothly near full viewport arrival
  const borderAlpha = gsap.utils.clamp(0, 1, 1 - (p - 0.82) / 0.16);
  polyLine.style.opacity = borderAlpha.toFixed(3);
  polyGlow.style.opacity = borderAlpha.toFixed(3);

  // Counter-scale inner imagery from zoomed-in to crisp 1.0
  const bgScale = BG_START_SCALE + (1 - BG_START_SCALE) * p;
  gsap.set(bgEl, { scale: bgScale });

  // Outer split words slide apart and fade as portal widens
  const wordFade = gsap.utils.clamp(0, 1, 1 - p * 1.9);
  gsap.set(wordLeft, { x: -p * 140, opacity: wordFade });
  gsap.set(wordRight, { x: p * 140, opacity: wordFade });

  // Inner scene copy enters cleanly once aperture dominates the screen
  const innerT = gsap.utils.clamp(0, 1, (p - 0.62) / 0.34);
  gsap.set(innerCopy, { opacity: innerT, y: (1 - innerT) * 28 });

  const mult = radius / minR;
  scaleReadout.textContent = `APERTURE ${mult.toFixed(2)}×`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
}

render(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  zoom,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(zoom.progress);
    },
  },
  0,
);

window.addEventListener('resize', () => render(zoom.progress));
