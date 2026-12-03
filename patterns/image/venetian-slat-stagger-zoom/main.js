/**
 * Venetian slat stagger zoom.
 *
 * Ten vertical clipped columns each hold an aligned slice of the same full-width photograph.
 * Scroll scrubs a staggered convergence where every slat zooms down from an enlarged crop,
 * levels its alternating vertical offset, and closes its inter-slat spacing into razor-tight
 * seamless alignment.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the venetian slats lag behind scroll
const SLAT_COUNT = 10; // number of vertical photo slats
const START_SCALE = 1.38; // initial zoom factor inside each slat before alignment
const START_OFFSET_Y = 26; // px alternating vertical offset between neighboring slats
const START_GAP = 6; // px half-gap on each side of a slat before seams close
const STAGGER = 0.048; // normalized timeline offset from left slat to right slat
const IMAGE_SRC = '/assets/abstract-03.jpg';
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-venetian]');
const readout = document.querySelector('[data-readout]');

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';

  const inner = document.createElement('div');
  inner.className = 'slat-inner';
  inner.style.left = `${-i * 100}%`;
  inner.style.transformOrigin = `${((i + 0.5) / SLAT_COUNT) * 100}% 50%`;

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = i === 0 ? 'Architectural stripe study' : '';
  if (i > 0) img.setAttribute('aria-hidden', 'true');

  const edge = document.createElement('div');
  edge.className = 'slat-edge';

  inner.appendChild(img);
  slat.append(inner, edge);
  container.appendChild(slat);

  const dir = i % 2 === 0 ? -1 : 1;
  slats.push({ slat, inner, edge, dir, start: i * STAGGER });
}

const slatDuration = 1 - STAGGER * (SLAT_COUNT - 1);
const state = { progress: 0 };

function updateSlats() {
  const p = Math.max(0, Math.min(1, state.progress));
  for (let i = 0; i < slats.length; i++) {
    const item = slats[i];
    const local = Math.max(0, Math.min(1, (p - item.start) / slatDuration));
    const eased = 1 - Math.pow(1 - local, 3);
    const rem = 1 - eased;

    const scale = 1 + (START_SCALE - 1) * rem;
    const offsetY = item.dir * START_OFFSET_Y * rem;
    const gap = START_GAP * rem;

    item.slat.style.marginLeft = `${gap.toFixed(2)}px`;
    item.slat.style.marginRight = `${gap.toFixed(2)}px`;
    item.slat.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
    item.inner.style.transform = `scale(${scale.toFixed(4)})`;
    item.edge.style.opacity = rem.toFixed(3);
  }

  const avgScale = 1 + (START_SCALE - 1) * (1 - p);
  const status = p > 0.96 ? 'SEAMLESS LOCK' : p < 0.1 ? 'OFFSET' : 'CONVERGING';
  readout.textContent = `SCALE ${avgScale.toFixed(2)}× · ${status}`;
}

updateSlats();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: updateSlats }, 0);
