/**
 * Scroll-driven 3D CSS cube rotating 90 degrees per product chapter.
 *
 * A single scrubbed ScrollTrigger timeline drives Y-axis rotation across three 90-degree turns
 * (0° -> -270°) to present all four lateral faces while keeping a subtle pitch so the solid top
 * cap reinforces 3D depth. Chapter indicators and the adjacent specification card stay synced.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the cube lags behind scroll
const PITCH_X = -11; // constant downward architectural tilt showing the top cap (degrees)
const START_Y = -8; // subtle starting yaw so 3D form reads immediately at scroll 0
const END_Y = -268; // final yaw locking onto face 4 (-270° with slight depth angle)
const CHAPTERS = [
  {
    idx: 'CHAPTER 01 / 04',
    title: 'Dual-Core DSP Engine',
    desc: 'Runs zero-delay analog ladder filters alongside granular tape modeling at full 96 kHz internal sample rate.',
    k1: 'Dynamic Range',
    v1: '118 dB SNR',
    k2: 'Architecture',
    v2: 'ARM Cortex-M7',
  },
  {
    idx: 'CHAPTER 02 / 04',
    title: 'CNC Milled Unibody',
    desc: 'Carved from a single billet of 6061 aerospace aluminum with recessed steel encoders and bead-blasted finish.',
    k1: 'Wall Tolerance',
    v1: '±0.02 mm',
    k2: 'Total Mass',
    v2: '620 Grams',
  },
  {
    idx: 'CHAPTER 03 / 04',
    title: 'High-Density Power Cell',
    desc: 'Eighteen hours of untethered field recording with passive thermal regulation and USB-PD quick recovery.',
    k1: 'Cell Capacity',
    v1: '4,800 mAh',
    k2: 'Fast Charge',
    v2: '80% in 45m',
  },
  {
    idx: 'CHAPTER 04 / 04',
    title: 'Studio & Modular I/O',
    desc: 'Class-compliant USB-C audio pairs with four DC-coupled CV outputs and low-jitter hardware MIDI sync.',
    k1: 'Audio Bus',
    v1: '4-In / 4-Out',
    k2: 'Clock Jitter',
    v2: '< 12 µs',
  },
];
// ---------------------------------------------------------------------------------------------

const pitch = document.querySelector('[data-pitch]');
const cube = document.querySelector('[data-cube]');
const shadow = document.querySelector('[data-shadow]');
const pips = [...document.querySelectorAll('[data-pip]')];
const degEl = document.querySelector('[data-deg]');
const idxEl = document.querySelector('[data-spec-idx]');
const titleEl = document.querySelector('[data-spec-title]');
const descEl = document.querySelector('[data-spec-desc]');
const k1El = document.querySelector('[data-k1]');
const v1El = document.querySelector('[data-v1]');
const k2El = document.querySelector('[data-k2]');
const v2El = document.querySelector('[data-v2]');

let currentChapter = -1;

function applyChapter(index) {
  if (index === currentChapter) return;
  currentChapter = index;
  const spec = CHAPTERS[index];
  idxEl.textContent = spec.idx;
  titleEl.textContent = spec.title;
  descEl.textContent = spec.desc;
  k1El.textContent = spec.k1;
  v1El.textContent = spec.v1;
  k2El.textContent = spec.k2;
  v2El.textContent = spec.v2;
  pips.forEach((pip, i) => pip.classList.toggle('is-active', i === index));
}

function renderAngle(progress) {
  const yaw = START_Y + (END_Y - START_Y) * progress;
  const pitchWave = PITCH_X - Math.sin(progress * Math.PI * 3) * 3;
  const cornerScale = 1 + Math.abs(Math.sin((yaw * Math.PI) / 90)) * 0.12;
  gsap.set(pitch, { rotateX: pitchWave });
  gsap.set(cube, { rotateY: yaw });
  gsap.set(shadow, { scaleX: cornerScale });
  degEl.textContent = `${String(Math.round(Math.abs(yaw))).padStart(3, '0')}°`;

  const chapter = Math.min(CHAPTERS.length - 1, Math.round(progress * (CHAPTERS.length - 1)));
  applyChapter(chapter);
}

// Render initial scroll 0 state synchronously before building ScrollTrigger.
renderAngle(0);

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
    renderAngle(state.progress);
  },
});
