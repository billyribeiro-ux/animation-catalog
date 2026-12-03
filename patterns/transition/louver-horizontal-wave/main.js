/**
 * Louver horizontal wave: eight wide horizontal 3D slats flip 180 degrees top-to-bottom
 * in a staggered wave, revealing the incoming scene on their reverse faces with directional
 * lighting shade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOUVER_COUNT = 8; // number of wide horizontal flipping louvers
const FLIP_DURATION = 1.15; // seconds for one louver to flip 180 degrees
const STAGGER = 0.14; // seconds between successive horizontal louvers
const EASE = 'power2.inOut'; // flip curve for each louver
const SHADE_MAX = 0.55; // peak shadow opacity near edge-on (90 degrees)
// ---------------------------------------------------------------------------------------------

const base = document.querySelector('[data-base]');
const louverStage = document.querySelector('[data-louver-stage]');
const topbar = document.querySelector('[data-topbar]');
const lensLabel = document.querySelector('[data-lens-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const templates = [...document.querySelectorAll('template[data-scene]')];

const META = [
  { light: false, bg: '#0d0f14', lens: 'Lens 01 / 02 · 50mm T1.4', label: 'Flip to Daylight Lens' },
  { light: true, bg: '#f1ece2', lens: 'Lens 02 / 02 · 85mm T2.0', label: 'Flip to Low-Light Lens' },
];

let active = 0;
let busy = false;
const slats = [];

function buildLouvers() {
  louverStage.innerHTML = '';
  slats.length = 0;
  for (let i = 0; i < LOUVER_COUNT; i++) {
    const slot = document.createElement('div');
    slot.className = 'slat-slot';
    slot.style.setProperty('--i', String(i));

    const slat = document.createElement('div');
    slat.className = 'slat';

    const front = document.createElement('div');
    front.className = 'face face--front';
    const frontInner = document.createElement('div');
    frontInner.className = 'face__inner';
    const frontShade = document.createElement('div');
    frontShade.className = 'face__shade';
    const frontSeam = document.createElement('div');
    frontSeam.className = 'face__seam';
    front.append(frontInner, frontShade, frontSeam);

    const back = document.createElement('div');
    back.className = 'face face--back';
    const backInner = document.createElement('div');
    backInner.className = 'face__inner';
    const backShade = document.createElement('div');
    backShade.className = 'face__shade';
    const backSeam = document.createElement('div');
    backSeam.className = 'face__seam';
    back.append(backInner, backShade, backSeam);

    slat.append(front, back);
    slot.append(slat);
    louverStage.append(slot);
    slats.push({ slat, frontInner, backInner, frontShade, backShade });
  }
}

function measure() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const slatH = vh / LOUVER_COUNT;
  louverStage.style.setProperty('--vw', `${vw}px`);
  louverStage.style.setProperty('--vh', `${vh}px`);
  louverStage.style.setProperty('--slat-h', `${slatH}px`);
}

function mountBase(sceneIdx) {
  base.innerHTML = '';
  base.appendChild(templates[sceneIdx].content.cloneNode(true));
  document.documentElement.style.background = META[sceneIdx].bg;
  document.body.style.background = META[sceneIdx].bg;
}

function populateSlats(fromIdx, toIdx) {
  slats.forEach(({ slat, frontInner, backInner, frontShade, backShade }) => {
    frontInner.innerHTML = '';
    backInner.innerHTML = '';
    frontInner.appendChild(templates[fromIdx].content.cloneNode(true));
    backInner.appendChild(templates[toIdx].content.cloneNode(true));
    gsap.set(slat, { rotationX: 0 });
    gsap.set(frontShade, { opacity: 0 });
    gsap.set(backShade, { opacity: SHADE_MAX });
  });
}

function flipWave() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;

  populateSlats(from, to);
  louverStage.classList.add('is-running');
  mountBase(to);

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      busy = false;
      louverStage.classList.remove('is-running');
    },
  });

  slats.forEach(({ slat, frontShade, backShade }, i) => {
    const start = i * STAGGER;
    tl.to(slat, { rotationX: -180, duration: FLIP_DURATION, ease: EASE }, start);
    tl.to(frontShade, { opacity: SHADE_MAX, duration: FLIP_DURATION * 0.5, ease: 'power1.in' }, start);
    tl.to(backShade, { opacity: 0, duration: FLIP_DURATION * 0.5, ease: 'power1.out' }, start + FLIP_DURATION * 0.5);
  });

  const midTime = (LOUVER_COUNT * STAGGER + FLIP_DURATION) * 0.48;
  tl.call(() => {
    topbar.classList.toggle('is-light', META[to].light);
    trigger.classList.toggle('is-light', META[to].light);
    lensLabel.textContent = META[to].lens;
    triggerLabel.textContent = META[to].label;
  }, [], midTime);
}

buildLouvers();
measure();
mountBase(active);
window.addEventListener('resize', measure);
trigger.addEventListener('click', flipWave);
