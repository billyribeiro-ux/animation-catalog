/**
 * Venetian Horizontal Slats: twelve horizontal 3D blind slats flip sequentially top-to-bottom
 * on scroll with subtle turning sheen to swap cleanly between two curated photographs.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 12; // number of horizontal venetian blind louvers
const PLATE_A = '/assets/abstract-03.jpg';
const PLATE_B = '/assets/abstract-01.jpg';
const SCRUB = 0.65; // scroll scrub lag in seconds
const SLAT_DURATION = 0.42; // normalized timeline share for one slat to rotate 180 degrees
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const slatsRoot = document.querySelector('[data-slats]');
const turnedEl = document.querySelector('[data-turned]');

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';

  const front = document.createElement('div');
  front.className = 'face front';
  front.style.backgroundImage = `url('${PLATE_A}')`;
  const frontGlint = document.createElement('div');
  frontGlint.className = 'glint';
  front.appendChild(frontGlint);

  const back = document.createElement('div');
  back.className = 'face back';
  back.style.backgroundImage = `url('${PLATE_B}')`;
  const backGlint = document.createElement('div');
  backGlint.className = 'glint';
  back.appendChild(backGlint);

  slat.append(front, back);
  slatsRoot.appendChild(slat);
  slats.push({ el: slat, front, back, frontGlint, backGlint, index: i });
}

const state = { progress: 0 };

function layout() {
  const w = Math.max(1, frame.clientWidth);
  const h = Math.max(1, frame.clientHeight);
  const slatH = h / SLAT_COUNT;

  slats.forEach(({ el, front, back, index }) => {
    const top = index * slatH;
    el.style.top = `${top}px`;
    el.style.height = `${slatH + 0.5}px`;

    front.style.backgroundSize = `${w}px ${h}px`;
    front.style.backgroundPosition = `0px ${-top}px`;

    back.style.backgroundSize = `${w}px ${h}px`;
    back.style.backgroundPosition = `0px ${-top}px`;
  });
  render();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const staggerSpan = 1 - SLAT_DURATION;
  let flippedCount = 0;

  for (let i = 0; i < SLAT_COUNT; i++) {
    const startAt = (i / (SLAT_COUNT - 1)) * staggerSpan;
    const local = Math.max(0, Math.min(1, (p - startAt) / SLAT_DURATION));
    const eased = easeInOutCubic(local);
    const angle = -180 * eased;
    const sinMid = Math.sin(eased * Math.PI);

    if (eased >= 0.5) flippedCount++;

    const { el, frontGlint, backGlint } = slats[i];
    el.style.transform = `rotateX(${angle.toFixed(2)}deg)`;
    frontGlint.style.opacity = (sinMid * 0.72).toFixed(3);
    backGlint.style.opacity = (sinMid * 0.72).toFixed(3);
  }

  turnedEl.textContent = `${String(flippedCount).padStart(2, '0')} / ${SLAT_COUNT}`;
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: render,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

layout();
new ResizeObserver(layout).observe(frame);
