/**
 * Perspective tunnel cards: five framed case-study cards travel continuously along the
 * 3D Z-axis out of a deep vanishing point, passing the camera one after another on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the 3D tunnel travel lags behind scroll
const Z_SPACING = 540; // Z-axis pixels separating consecutive cards along the tunnel
const FOCAL_Z = 10; // foreground focal Z coordinate where the active card sits cleanly
const EXIT_Z = 520; // Z distance past the focal plane where a passing card fades away
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const pips = [...document.querySelectorAll('[data-pips] span')];
const activeLabel = document.querySelector('[data-active]');
const zReadout = document.querySelector('[data-z-readout]');

const count = cards.length;
const totalTravel = (count - 1) * Z_SPACING;
const titles = cards.map((card) => card.querySelector('h2').textContent);

const render = (progress) => {
  const travel = progress * totalTravel;
  zReadout.textContent = `Z-DEPTH ${String(Math.round(travel)).padStart(4, '0')}mm`;

  let nearestIndex = 0;
  let nearestDist = Infinity;

  cards.forEach((card, index) => {
    const z = FOCAL_Z - index * Z_SPACING + travel;
    const dist = Math.abs(z - FOCAL_Z);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestIndex = index;
    }

    // Cards brighten as they rush out of the vanishing point and dissolve past the camera.
    let opacity = 1;
    if (z < -120) {
      opacity = gsap.utils.clamp(0.18, 1, gsap.utils.mapRange(-2200, -120, 0.18, 1, z));
    } else if (z > 120) {
      opacity = gsap.utils.clamp(0, 1, gsap.utils.mapRange(120, EXIT_Z, 1, 0, z));
    }

    const ox = Number(card.dataset.ox);
    const oy = Number(card.dataset.oy);
    const ry = Number(card.dataset.ry);
    const visible = z < EXIT_Z + 40 && z > -2600;

    gsap.set(card, {
      x: ox,
      y: oy,
      z,
      rotateY: ry,
      opacity: visible ? opacity : 0,
      visibility: visible ? 'visible' : 'hidden',
      zIndex: count - index + Math.round(z / 80) + 30,
    });
  });

  activeLabel.textContent = `0${nearestIndex + 1} / 0${count} · ${titles[nearestIndex]}`;
  pips.forEach((pip, i) => pip.classList.toggle('active', i === nearestIndex));
};

const state = { progress: 0 };
render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
