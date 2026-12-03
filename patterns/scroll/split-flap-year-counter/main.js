/**
 * Pinned mechanical split-flap year counter driven by scroll.
 *
 * Four double-leaved digit housings perform true 3D split-flap transitions across five archival
 * milestones (1958 -> 1969 -> 1984 -> 2001 -> 2026). During each transition window the upper leaf
 * folds downward from 0° to -90° with dynamic hinge shading, revealing the incoming digit's top
 * half before the lower leaf unfolds into place while the archival caption and plate swap.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the split-flap drums lag behind scroll
const DIGIT_STAGGER = 0.08; // fraction of each flip window separating changing digit columns
const FLIP_WINDOWS = [
  [0.12, 0.24],
  [0.37, 0.5],
  [0.62, 0.75],
  [0.85, 0.96],
];
const MILESTONES = [
  {
    year: '1958',
    meta: 'PLATE 01 / 05 · ZÜRICH & ULM',
    title: 'The Modular Typographic Grid',
    desc: 'Swiss workshops codify asymmetric column ratios and grotesque type scales, setting the foundation for modern editorial systems.',
    img: '/assets/abstract-02.jpg',
  },
  {
    year: '1969',
    meta: 'PLATE 02 / 05 · MILAN & FRANKFURT',
    title: 'Electromechanical Solari Boards',
    desc: 'Split-flap departure displays turn public transit concourses into kinetic typography, clattering through schedules with instant legibility.',
    img: '/assets/abstract-04.jpg',
  },
  {
    year: '1984',
    meta: 'PLATE 03 / 05 · PALO ALTO',
    title: 'Bitmapped Desktop Publishing',
    desc: 'PostScript outlines and WYSIWYG screens bring precision page composition out of phototypesetting rooms onto the studio desk.',
    img: '/assets/abstract-06.jpg',
  },
  {
    year: '2001',
    meta: 'PLATE 04 / 05 · LONDON & TOKYO',
    title: 'Generative & Responsive Grids',
    desc: 'Fluid browser viewports and scriptable stylesheets transform fixed print layouts into living, proportion-aware interfaces.',
    img: '/assets/abstract-07.jpg',
  },
  {
    year: '2026',
    meta: 'PLATE 05 / 05 · GLOBAL STUDIO',
    title: 'Scroll-Coupled Kinetic Archives',
    desc: 'Variable type axes, hardware-accelerated transforms and scrubbed timelines merge editorial pacing with tactile mechanical feel.',
    img: '/assets/abstract-01.jpg',
  },
];
// ---------------------------------------------------------------------------------------------

const slots = [...document.querySelectorAll('[data-slot]')].map((el) => ({
  staticTop: el.querySelector('[data-static-top]'),
  staticBottom: el.querySelector('[data-static-bottom]'),
  flapTop: el.querySelector('[data-flap-top]'),
  flapTopChar: el.querySelector('[data-flap-top-char]'),
  shadeTop: el.querySelector('[data-shade-top]'),
  flapBottom: el.querySelector('[data-flap-bottom]'),
  flapBottomChar: el.querySelector('[data-flap-bottom-char]'),
  shadeBottom: el.querySelector('[data-shade-bottom]'),
}));

const ruler = document.querySelector('[data-ruler]');
const rulerYears = [...document.querySelectorAll('[data-ry]')];
const needle = document.querySelector('[data-needle]');
const thumbEl = document.querySelector('[data-thumb]');
const metaEl = document.querySelector('[data-meta]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const statusEl = document.querySelector('[data-status]');

let activeCardIndex = -1;

function setCard(index) {
  if (index === activeCardIndex) return;
  activeCardIndex = index;
  const item = MILESTONES[index];
  thumbEl.src = item.img;
  metaEl.textContent = item.meta;
  titleEl.textContent = item.title;
  descEl.textContent = item.desc;
  rulerYears.forEach((el, i) => el.classList.toggle('is-active', i === index));
}

function setSlotState(slot, fromChar, toChar, t) {
  if (fromChar === toChar || t <= 0.001) {
    slot.staticTop.textContent = fromChar;
    slot.staticBottom.textContent = fromChar;
    slot.flapTopChar.textContent = fromChar;
    slot.flapBottomChar.textContent = fromChar;
    gsap.set(slot.flapTop, { rotateX: 0, autoAlpha: 1 });
    gsap.set(slot.flapBottom, { rotateX: 90, autoAlpha: 0 });
    gsap.set(slot.shadeTop, { opacity: 0 });
    gsap.set(slot.shadeBottom, { opacity: 0 });
    return;
  }

  if (t >= 0.999) {
    slot.staticTop.textContent = toChar;
    slot.staticBottom.textContent = toChar;
    slot.flapTopChar.textContent = toChar;
    slot.flapBottomChar.textContent = toChar;
    gsap.set(slot.flapTop, { rotateX: 0, autoAlpha: 1 });
    gsap.set(slot.flapBottom, { rotateX: 90, autoAlpha: 0 });
    gsap.set(slot.shadeTop, { opacity: 0 });
    gsap.set(slot.shadeBottom, { opacity: 0 });
    return;
  }

  slot.staticTop.textContent = toChar;
  slot.staticBottom.textContent = fromChar;
  slot.flapTopChar.textContent = fromChar;
  slot.flapBottomChar.textContent = toChar;

  if (t < 0.5) {
    const k = t / 0.5;
    gsap.set(slot.flapTop, { rotateX: -90 * k, autoAlpha: 1 });
    gsap.set(slot.shadeTop, { opacity: 0.58 * k });
    gsap.set(slot.flapBottom, { rotateX: 90, autoAlpha: 0 });
    gsap.set(slot.shadeBottom, { opacity: 0 });
  } else {
    const k = (t - 0.5) / 0.5;
    gsap.set(slot.flapTop, { rotateX: -90, autoAlpha: 0 });
    gsap.set(slot.shadeTop, { opacity: 0 });
    gsap.set(slot.flapBottom, { rotateX: 90 * (1 - k), autoAlpha: 1 });
    gsap.set(slot.shadeBottom, { opacity: 0.48 * (1 - k) });
  }
}

function render(progress) {
  let fromIdx = 0;
  let toIdx = 0;
  let local = 0;
  let flipping = false;

  for (let i = 0; i < FLIP_WINDOWS.length; i++) {
    const [start, end] = FLIP_WINDOWS[i];
    if (progress < start) {
      fromIdx = i;
      toIdx = i;
      local = 0;
      break;
    }
    if (progress >= start && progress <= end) {
      fromIdx = i;
      toIdx = i + 1;
      local = (progress - start) / (end - start);
      flipping = true;
      break;
    }
    fromIdx = i + 1;
    toIdx = i + 1;
    local = 0;
  }

  const fromYear = MILESTONES[fromIdx].year;
  const toYear = MILESTONES[toIdx].year;

  let changeRank = 0;
  slots.forEach((slot, i) => {
    const changed = fromYear[i] !== toYear[i];
    let digitT = 0;
    if (flipping && changed) {
      const offset = changeRank * DIGIT_STAGGER;
      const span = Math.max(0.45, 1 - DIGIT_STAGGER * 2);
      digitT = Math.max(0, Math.min(1, (local - offset) / span));
      changeRank++;
    }
    setSlotState(slot, fromYear[i], toYear[i], digitT);
  });

  const shownIdx = flipping && local >= 0.25 ? toIdx : fromIdx;
  setCard(shownIdx);

  const maxNeedleX = Math.max(0, ruler.clientWidth - needle.offsetWidth);
  gsap.set(needle, { x: maxNeedleX * progress });
  statusEl.textContent = flipping
    ? `FLIPPING ${fromYear} → ${toYear}`
    : `ERA 0${shownIdx + 1} · ${MILESTONES[shownIdx].year}`;
}

// Paint scroll 0 state synchronously before registering ScrollTrigger.
render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});

window.addEventListener('resize', () => render(state.progress));
