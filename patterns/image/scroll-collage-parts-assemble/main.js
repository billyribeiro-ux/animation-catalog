/**
 * Collage parts assemble. The poster's clippings, labels and barcode start scattered around
 * the bench, each with its own offset and tilt, and one scrubbed timeline carries them onto
 * the board in sequence; the tapes drop last, and the board itself lifts from a slight
 * shrink to full size as the pass completes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the assembly lags behind the scroll
const IMAGE_EASE = 'power3.out'; // clippings settle hard and slow into place
const TEXT_EASE = 'power2.out';
const TAPE_START = 0.68; // timeline position where the first tape drops
// Scatter: [x px, y px, rotation deg] each piece starts away from its printed slot.
const SCATTER = {
  '.p-head': [40, -150, -5],
  '.p-kick': [150, -130, 7],
  '.p-img.a': [-210, -110, -11],
  '.p-img.b': [160, -150, 9],
  '.p-img.c': [240, 60, 11],
  '.p-cap.a': [-160, 90, -4],
  '.p-cap.b': [120, 110, 5],
  '.p-bar': [0, 170, -7],
  '.p-foot': [60, 150, 4],
};
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const pieces = [...document.querySelectorAll('[data-piece]')];
const tapes = [...document.querySelectorAll('[data-tape]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Starting states live outside the timeline so the first frame is already scattered.
pieces.forEach((piece) => {
  const key = `.${[...piece.classList].find((c) => c.startsWith('p-'))}`;
  const [x, y, rot] = SCATTER[key] || [0, 120, 0];
  const isArt = piece.classList.contains('p-img') || piece.classList.contains('p-head');
  gsap.set(piece, { x, y, rotation: rot, opacity: isArt ? 1 : 0.35 });
});
gsap.set(tapes, { scale: 1.55, y: -46 });
gsap.set(poster, { scale: 0.955, rotation: -0.7 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      fill.style.transform = `scaleX(${self.progress})`;
    },
  },
});

timeline.to(poster, { scale: 1, rotation: 0, ease: 'power1.out' }, 0);

const land = (selector, at, ease, extra = {}) => {
  const targets = pieces.filter((piece) => piece.matches(selector));
  timeline.to(targets, { x: 0, y: 0, rotation: 0, opacity: 1, ease, ...extra }, at);
};
land('.p-img.a', 0.04, IMAGE_EASE, { duration: 0.4 });
land('.p-head', 0.1, IMAGE_EASE, { duration: 0.4 });
land('.p-img.b', 0.18, IMAGE_EASE, { duration: 0.4 });
land('.p-img.c', 0.24, IMAGE_EASE, { duration: 0.4 });
land('.p-kick', 0.3, TEXT_EASE, { duration: 0.3 });
land('.p-cap.a', 0.34, TEXT_EASE, { duration: 0.3 });
land('.p-cap.b', 0.38, TEXT_EASE, { duration: 0.3 });
land('.p-bar', 0.42, TEXT_EASE, { duration: 0.3 });
land('.p-foot', 0.46, TEXT_EASE, { duration: 0.3 });

tapes.forEach((tape, index) => {
  timeline.to(tape, { y: 0, scale: 1, opacity: 0.92, ease: 'power3.in', duration: 0.16 }, TAPE_START + index * 0.08);
});
