/**
 * Curtain center zip open: a vertical central zipper slider travels smoothly from top to
 * bottom, unzipping the outgoing view into two curved parting halves that peel outward to
 * reveal the incoming scene underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // total seconds for the top-to-bottom unzip and full curtain parting
const ZIP_SPAN = 0.68; // normalized time for the zipper pull to reach the bottom edge
const PEEL_SPAN = 0.48; // normalized time for each vertical slice to peel outward once unzipped
const SAMPLES = 18; // vertical polygon vertices defining the smooth curved parting edge
const EASE = 'power1.inOut'; // pacing curve for the zipper pull and parting drapes
// ---------------------------------------------------------------------------------------------

const base = document.querySelector('[data-base]');
const zipStage = document.querySelector('[data-zip-stage]');
const halfLeft = document.querySelector('[data-half="left"]');
const halfRight = document.querySelector('[data-half="right"]');
const zipSvg = document.querySelector('[data-zip-svg]');
const seamClosed = document.querySelector('[data-seam-closed]');
const seamLeft = document.querySelector('[data-seam-left]');
const seamRight = document.querySelector('[data-seam-right]');
const slider = document.querySelector('[data-slider]');
const topbar = document.querySelector('[data-topbar]');
const lookLabel = document.querySelector('[data-look-label]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const templates = [...document.querySelectorAll('template[data-scene]')];

const META = [
  { light: false, bg: '#12151c', look: 'Look 01 / 02 · Tailored Wool', label: 'Unzip Collection 02' },
  { light: true, bg: '#f4f0e8', look: 'Look 02 / 02 · Silk Organza', label: 'Unzip Collection 01' },
];

let active = 0;
let busy = false;
let vw = window.innerWidth;
let vh = window.innerHeight;

function measure() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  zipSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
}
window.addEventListener('resize', measure);
measure();

function mountBase(sceneIdx) {
  base.innerHTML = '';
  base.appendChild(templates[sceneIdx].content.cloneNode(true));
  document.documentElement.style.background = META[sceneIdx].bg;
  document.body.style.background = META[sceneIdx].bg;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function updateZip(p) {
  const front = p * (ZIP_SPAN + PEEL_SPAN);
  const zipFrac = clamp01(front / ZIP_SPAN);
  const zipY = zipFrac * vh;

  const leftPts = ['0% 0%'];
  const rightPts = ['100% 0%'];
  let leftPath = '';
  let rightPath = '';

  for (let i = 0; i <= SAMPLES; i++) {
    const yFrac = i / SAMPLES;
    const yPct = yFrac * 100;
    const yPx = yFrac * vh;
    const local = clamp01((front - yFrac * ZIP_SPAN) / PEEL_SPAN);
    const open = local * local * (3 - 2 * local);

    const lxPct = Math.max(-2, 50 - 52 * open);
    const rxPct = Math.min(102, 50 + 52 * open);
    leftPts.push(`${lxPct.toFixed(2)}% ${yPct.toFixed(2)}%`);
    rightPts.push(`${rxPct.toFixed(2)}% ${yPct.toFixed(2)}%`);

    if (yFrac <= zipFrac + 0.02) {
      const lxPx = (lxPct / 100) * vw;
      const rxPx = (rxPct / 100) * vw;
      const cmd = leftPath === '' ? 'M' : 'L';
      leftPath += `${cmd} ${lxPx.toFixed(1)} ${yPx.toFixed(1)} `;
      rightPath += `${cmd} ${rxPx.toFixed(1)} ${yPx.toFixed(1)} `;
    }
  }

  leftPts.push('0% 100%');
  rightPts.push('100% 100%');

  halfLeft.style.clipPath = `polygon(${leftPts.join(', ')})`;
  halfRight.style.clipPath = `polygon(${rightPts.join(', ')})`;

  seamLeft.setAttribute('d', leftPath);
  seamRight.setAttribute('d', rightPath);

  if (zipFrac < 0.995) {
    seamClosed.setAttribute('d', `M ${(vw / 2).toFixed(1)} ${zipY.toFixed(1)} L ${(vw / 2).toFixed(1)} ${vh}`);
    slider.setAttribute('transform', `translate(${(vw / 2).toFixed(1)}, ${zipY.toFixed(1)})`);
    slider.style.opacity = '1';
  } else {
    seamClosed.setAttribute('d', '');
    const fade = clamp01((1 - p) / 0.14);
    slider.setAttribute('transform', `translate(${(vw / 2).toFixed(1)}, ${(vh + 16).toFixed(1)})`);
    slider.style.opacity = fade.toFixed(3);
  }
}

function unzipView() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const state = { p: 0 };

  halfLeft.innerHTML = '';
  halfRight.innerHTML = '';
  halfLeft.appendChild(templates[from].content.cloneNode(true));
  halfRight.appendChild(templates[from].content.cloneNode(true));
  updateZip(0);

  zipStage.classList.add('is-running');
  mountBase(to);

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      busy = false;
      zipStage.classList.remove('is-running');
    },
  });

  tl.to(state, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      updateZip(state.p);
    },
  }, 0);

  tl.call(() => {
    topbar.classList.toggle('is-light', META[to].light);
    trigger.classList.toggle('is-light', META[to].light);
    lookLabel.textContent = META[to].look;
    triggerLabel.textContent = META[to].label;
  }, [], DURATION * 0.56);
}

mountBase(active);
trigger.addEventListener('click', unzipView);
