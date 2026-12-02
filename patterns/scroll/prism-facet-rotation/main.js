/**
 * Prism Facet Rotation: three case-study faces are assembled into an equilateral 3D CSS
 * triangular prism (120° apart, offset by the exact apothem) and rotated around the Y axis
 * by a scrubbed ScrollTrigger timeline with directional depth shading on receding faces.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the prism rotation lags behind scroll
const FACE_WIDTH = 580; // px width of each prism face
const TILT_X = -5; // subtle downward pitch in degrees to expose 3D depth
const MAX_SHADE = 0.58; // peak darkness applied to faces angled away from camera
// ---------------------------------------------------------------------------------------------

const prism = document.querySelector('[data-prism]');
const facets = [...document.querySelectorAll('[data-facet]')];
const shades = [...document.querySelectorAll('[data-shade]')];
const navItems = [...document.querySelectorAll('[data-nav] span')];
const angleEl = document.querySelector('[data-angle]');
const faceCodeEl = document.querySelector('[data-face-code]');
const fillEl = document.querySelector('[data-fill]');

// Equilateral triangle apothem: W / (2 * tan(60 deg)) = W / (2 * sqrt(3))
const APOTHEM = FACE_WIDTH / (2 * Math.sqrt(3));

facets.forEach((facet, i) => {
  facet.style.transform = `rotateY(${i * 120}deg) translateZ(${APOTHEM.toFixed(1)}px)`;
});

const rig = { deg: 0 };

function updatePrism(deg) {
  const progress = deg / 240;
  const active = Math.max(0, Math.min(2, Math.round(deg / 120)));

  gsap.set(prism, {
    z: -APOTHEM,
    rotateX: TILT_X,
    rotateY: -deg,
  });

  shades.forEach((shade, i) => {
    const faceAngle = i * 120 - deg;
    const rad = (faceAngle * Math.PI) / 180;
    const facing = Math.max(0, Math.cos(rad));
    shade.style.opacity = ((1 - facing) * MAX_SHADE).toFixed(3);
  });

  angleEl.textContent = `ROTATION ${String(Math.round(deg)).padStart(3, '0')}° · FACE 0${active + 1}`;
  faceCodeEl.textContent = `${active + 1} / 3`;
  gsap.set(fillEl, { scaleX: progress });
  navItems.forEach((item, i) => item.classList.toggle('is-active', i === active));
}

// Render initial facet state synchronously before ScrollTrigger runs
updatePrism(0);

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
  rig,
  {
    deg: 240,
    ease: 'none',
    duration: 1,
    onUpdate() {
      updatePrism(rig.deg);
    },
  },
  0,
);
