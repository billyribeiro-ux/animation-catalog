/**
 * Accordion pleat compress: the outgoing view hinges along alternating vertical creases into
 * four 3D folded pleats that compress horizontally toward center, swaps faces at peak fold,
 * and unfolds completely flat as the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PLEAT_COUNT = 4; // hinged vertical accordion pleats (must be even)
const FOLD_DURATION = 0.96; // seconds to compress into folded pleats or unfold flat
const MAX_ANGLE = 72; // peak fold angle in degrees at maximum horizontal compression
const EASE_COMPRESS = 'power2.inOut'; // curve for folding inward
const EASE_UNFOLD = 'power2.inOut'; // curve for unfolding flat
const SHADE_MAX = 0.54; // peak shadow opacity inside alternating valley pleats
// ---------------------------------------------------------------------------------------------

const base = document.querySelector('[data-base]');
const pleatBackdrop = document.querySelector('[data-pleat-backdrop]');
const pleatStage = document.querySelector('[data-pleat-stage]');
const topbar = document.querySelector('[data-topbar]');
const folioLabel = document.querySelector('[data-folio-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const templates = [...document.querySelectorAll('template[data-scene]')];

const META = [
  { dark: false, bg: '#f4efe5', folio: 'Folio 01 / 02 · Washi Spread', label: 'Fold to Folio 02' },
  { dark: true, bg: '#101624', folio: 'Folio 02 / 02 · Sumi Indigo', label: 'Fold to Folio 01' },
];

let active = 0;
let busy = false;
let vw = window.innerWidth;
let vh = window.innerHeight;
let pw = vw / PLEAT_COUNT;
let currentAngle = 0;

const pleats = [];

function buildPleats() {
  pleatStage.innerHTML = '';
  pleats.length = 0;
  for (let i = 0; i < PLEAT_COUNT; i++) {
    const el = document.createElement('div');
    el.className = 'pleat';
    const inner = document.createElement('div');
    inner.className = 'pleat__inner';
    const shade = document.createElement('div');
    shade.className = 'pleat__shade';
    const crease = document.createElement('div');
    crease.className = 'pleat__crease';
    el.append(inner, shade, crease);
    pleatStage.append(el);
    pleats.push({ el, inner, shade, index: i });
  }
}

function layoutPleats(angleDeg) {
  currentAngle = angleDeg;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const compressedW = vw * cos;
  const startX = (vw - compressedW) / 2;
  const foldRatio = angleDeg / MAX_ANGLE;

  pleats.forEach(({ el, inner, shade, index }) => {
    const isEven = index % 2 === 0;
    el.style.width = `${pw + 0.5}px`;
    inner.style.transform = `translateX(${-index * pw}px)`;
    if (isEven) {
      el.style.transformOrigin = '0% 50%';
      const x = startX + index * pw * cos;
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) rotateY(${angleDeg.toFixed(2)}deg)`;
      shade.style.opacity = (foldRatio * SHADE_MAX * 0.32).toFixed(3);
    } else {
      el.style.transformOrigin = '100% 50%';
      const x = startX + (index + 1) * pw * cos - pw;
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) rotateY(${(-angleDeg).toFixed(2)}deg)`;
      shade.style.opacity = (foldRatio * SHADE_MAX).toFixed(3);
    }
  });
}

function measure() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  pw = vw / PLEAT_COUNT;
  pleatStage.style.setProperty('--vw', `${vw}px`);
  pleatStage.style.setProperty('--vh', `${vh}px`);
  layoutPleats(currentAngle);
}

function mountBase(sceneIdx) {
  base.innerHTML = '';
  base.appendChild(templates[sceneIdx].content.cloneNode(true));
  document.documentElement.style.background = META[sceneIdx].bg;
  document.body.style.background = META[sceneIdx].bg;
}

function populatePleats(sceneIdx) {
  pleats.forEach(({ inner }) => {
    inner.innerHTML = '';
    inner.appendChild(templates[sceneIdx].content.cloneNode(true));
  });
}

function runAccordion() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const state = { angle: 0 };

  populatePleats(from);
  layoutPleats(0);
  pleatBackdrop.classList.add('is-running');
  pleatStage.classList.add('is-running');
  mountBase(to);

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      busy = false;
      pleatBackdrop.classList.remove('is-running');
      pleatStage.classList.remove('is-running');
      layoutPleats(0);
    },
  });

  tl.to(state, {
    angle: MAX_ANGLE,
    duration: FOLD_DURATION,
    ease: EASE_COMPRESS,
    onUpdate() {
      layoutPleats(state.angle);
    },
  }, 0);

  tl.call(() => {
    populatePleats(to);
    layoutPleats(MAX_ANGLE);
    topbar.classList.toggle('is-dark', META[to].dark);
    trigger.classList.toggle('is-dark', META[to].dark);
    folioLabel.textContent = META[to].folio;
    triggerLabel.textContent = META[to].label;
  }, [], FOLD_DURATION);

  tl.to(state, {
    angle: 0,
    duration: FOLD_DURATION,
    ease: EASE_UNFOLD,
    onUpdate() {
      layoutPleats(state.angle);
    },
  }, FOLD_DURATION + 0.04);
}

buildPleats();
measure();
mountBase(active);
window.addEventListener('resize', measure);
trigger.addEventListener('click', runAccordion);
