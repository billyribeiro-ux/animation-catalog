/**
 * Venetian blind chapters: two stacked sets of horizontal 3D louvers rotate open in a
 * staggered wave on scroll, revealing three full-bleed editorial chapters beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of horizontal louver slats per full-bleed chapter
const SCRUB = 0.85; // seconds the slat rotation lags behind scroll
const STAGGER_SPAN = 0.18; // normalized scroll span across which slats begin opening
const SLAT_DURATION = 0.24; // normalized scroll duration for each slat to tilt 0 -> 90 deg
// ---------------------------------------------------------------------------------------------

const blindLayers = [...document.querySelectorAll('[data-blind]')].sort(
  (a, b) => Number(a.dataset.blind) - Number(b.dataset.blind),
);
const copies = [...document.querySelectorAll('[data-copy]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const angleReadout = document.querySelector('[data-angle]');

const blindSets = blindLayers.map((layer) => {
  const img = layer.dataset.img;
  const slats = [];
  const shades = [];
  for (let i = 0; i < SLAT_COUNT; i++) {
    const row = document.createElement('div');
    row.className = 'slat-row';
    const slat = document.createElement('div');
    slat.className = 'slat';
    slat.style.backgroundImage = `linear-gradient(120deg, rgba(13, 12, 11, 0.56), rgba(13, 12, 11, 0.16) 55%, rgba(13, 12, 11, 0.52)), url('${img}')`;
    slat.style.backgroundSize = `100vw ${SLAT_COUNT * 100}%`;
    slat.style.backgroundPosition = `50% ${(i / (SLAT_COUNT - 1)) * 100}%`;
    const shade = document.createElement('div');
    shade.className = 'slat-shade';
    slat.appendChild(shade);
    row.appendChild(slat);
    layer.appendChild(row);
    slats.push(slat);
    shades.push(shade);
  }
  return { slats, shades };
});

// Initial states set outside the scrubbed timeline so scroll=0 is exact.
gsap.set(copies[0], { autoAlpha: 1, y: 0 });
gsap.set(copies[1], { autoAlpha: 0, y: 26 });
gsap.set(copies[2], { autoAlpha: 0, y: 26 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const chapter = p < 0.34 ? 0 : p < 0.78 ? 1 : 2;
      dots.forEach((dot, idx) => dot.classList.toggle('active', idx === chapter));
      const waveA = gsap.utils.clamp(0, 1, (p - 0.05) / 0.42);
      const waveB = gsap.utils.clamp(0, 1, (p - 0.52) / 0.42);
      const deg = Math.round((p < 0.5 ? waveA : waveB) * 90);
      angleReadout.textContent = `LOUVER ${String(deg).padStart(2, '0')}°`;
    },
  },
});

// Transition 1: Chapter I slats rotate open (0.05 -> 0.47).
blindSets[0].slats.forEach((slat, i) => {
  const start = 0.05 + (i / (SLAT_COUNT - 1)) * STAGGER_SPAN;
  tl.to(slat, { rotateX: 90, duration: SLAT_DURATION, ease: 'power1.inOut' }, start);
  tl.to(blindSets[0].shades[i], { opacity: 0.9, duration: SLAT_DURATION * 0.85, ease: 'power1.in' }, start);
});

tl.to(copies[0], { autoAlpha: 0, y: -22, duration: 0.14, ease: 'power2.in' }, 0.18);
tl.to(copies[1], { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.28);

// Transition 2: Chapter II slats rotate open (0.52 -> 0.94).
blindSets[1].slats.forEach((slat, i) => {
  const start = 0.52 + (i / (SLAT_COUNT - 1)) * STAGGER_SPAN;
  tl.to(slat, { rotateX: 90, duration: SLAT_DURATION, ease: 'power1.inOut' }, start);
  tl.to(blindSets[1].shades[i], { opacity: 0.9, duration: SLAT_DURATION * 0.85, ease: 'power1.in' }, start);
});

tl.to(copies[1], { autoAlpha: 0, y: -22, duration: 0.14, ease: 'power2.in' }, 0.64);
tl.to(copies[2], { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.78);
