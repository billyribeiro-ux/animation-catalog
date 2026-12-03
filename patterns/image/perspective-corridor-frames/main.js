/**
 * Three recessed gallery frames glide smoothly forward in Z-depth on scroll,
 * bringing each photograph into sharp focus while receding frames soften.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const Z_SPACING = 680; // depth separation between adjacent frames in px
const MAX_BLUR = 7; // depth-of-field blur in px for distant frames
const SCRUB = 0.9; // seconds the corridor lags behind scroll
// ---------------------------------------------------------------------------------------------

const frames = [...document.querySelectorAll('[data-frame]')];
const titleEl = document.querySelector('[data-title]');
const subEl = document.querySelector('[data-sub]');
const indexEl = document.querySelector('[data-index]');

const META = [
  { title: 'Room I · Striated Horizon', sub: 'Depth 0.0m — Focused' },
  { title: 'Room II · Mosaic Relief', sub: 'Depth 6.8m — Focused' },
  { title: 'Room III · Matrix Grid', sub: 'Depth 13.6m — Focused' },
];

const camera = { z: 0 };

function layout() {
  const maxTravel = Z_SPACING * (frames.length - 1);
  const activeIdx = Math.max(0, Math.min(frames.length - 1, Math.round(camera.z / Z_SPACING)));

  frames.forEach((el, index) => {
    const relZ = camera.z - index * Z_SPACING; // 0 when in focus, negative when recessed, positive when passed
    const dist = Math.abs(relZ) / Z_SPACING;

    let opacity = 1;
    if (relZ > 0) {
      opacity = Math.max(0, 1 - relZ / (Z_SPACING * 0.55));
    } else {
      opacity = Math.max(0.18, 1 - dist * 0.42);
    }

    const blur = Math.min(MAX_BLUR, dist * 4.5);
    const yOffset = relZ < 0 ? -dist * 18 : 0;

    el.style.transform = `translate(-50%, -50%) translate3d(0, ${yOffset}px, ${relZ}px)`;
    el.style.opacity = opacity.toFixed(3);
    el.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none';
    el.style.zIndex = String(100 - index);
  });

  titleEl.textContent = META[activeIdx].title;
  subEl.textContent = META[activeIdx].sub;
  indexEl.textContent = `0${activeIdx + 1} / 0${frames.length}`;
  return maxTravel;
}

const maxTravel = layout();

gsap.to(camera, {
  z: maxTravel,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: layout,
});
