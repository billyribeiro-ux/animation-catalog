/**
 * Split-column sticky media: narrative chapters scroll naturally on the left while a
 * CSS-sticky right-hand media plate crossfades smoothly across four framed artworks.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the crossfade lags behind scroll
const SETTLE_SCALE = 1.07; // slight zoom-in on incoming plates that settles to 1.0
const FADE_WINDOW = 0.14; // scroll width of each crossfade ramp between chapters
const CAPTIONS = [
  'Mesh Study — Chromatic Dawn',
  'Orbit Arcs — Radial Field',
  'Dune Contour — Relief Study',
  'Solar Discs — Harmonic Balance',
];
// ---------------------------------------------------------------------------------------------

const chapters = [...document.querySelectorAll('[data-chapter]')];
const plates = [...document.querySelectorAll('[data-plate]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const plateTag = document.querySelector('[data-plate-tag]');
const plateTitle = document.querySelector('[data-plate-title]');

const count = plates.length;
const state = { progress: 0 };

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function renderState(progress) {
  // Map 0..1 cleanly to chapter centers 0, 1/3, 2/3, 1 so each stop sits squarely on a plate.
  const scaled = progress * (count - 1);
  const nearest = Math.round(scaled);

  plates.forEach((plate, index) => {
    let opacity = 0;
    if (index === 0) {
      opacity = 1;
    } else {
      const transitionCenter = (index - 0.5) / (count - 1);
      opacity = smoothstep(transitionCenter - FADE_WINDOW * 0.5, transitionCenter + FADE_WINDOW * 0.5, progress);
    }
    const localScale = index === 0 ? 1 + (SETTLE_SCALE - 1) * (1 - Math.min(1, progress * 3)) * 0.35 : SETTLE_SCALE - (SETTLE_SCALE - 1) * opacity;
    gsap.set(plate, { opacity, scale: localScale, zIndex: index + 1 });
  });

  chapters.forEach((chapter, index) => {
    chapter.classList.toggle('is-active', index === nearest);
  });

  bars.forEach((bar, index) => {
    const segStart = index / count;
    const segEnd = (index + 1) / count;
    const fill = Math.max(0, Math.min(1, (progress - segStart) / (segEnd - segStart)));
    const adjusted = index === 0 && progress === 0 ? 1 : fill;
    gsap.set(bar, { scaleX: index < nearest ? 1 : index === nearest ? Math.max(0.28, adjusted) : 0 });
  });

  plateTag.textContent = `PLATE ${String(nearest + 1).padStart(2, '0')} · ${String(count).padStart(2, '0')}`;
  plateTitle.textContent = CAPTIONS[nearest];
}

renderState(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-split]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderState(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderState(state.progress),
}, 0);
