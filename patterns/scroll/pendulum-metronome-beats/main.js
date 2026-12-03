/**
 * Pendulum metronome beats: a pinned mechanical metronome arm swings between opposing
 * chapter cards on scroll, sliding its brass weight down as tempo rises and locking each beat
 * into focus.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the pendulum trails scroll
const MAX_ANGLE = 32; // degrees of swing to each side
const WEIGHT_TRAVEL = 148; // px the brass weight slides down the rod
const BPMS = [60, 108, 144]; // tempo readout at beats 1, 2, 3
// ---------------------------------------------------------------------------------------------

const arm = document.querySelector('[data-arm]');
const weight = document.querySelector('[data-weight]');
const cards = [...document.querySelectorAll('[data-card]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const bpmEl = document.querySelector('[data-bpm]');
const beatEl = document.querySelector('[data-beat]');

function applyState(progress) {
  const p = gsap.utils.clamp(0, 1, progress);
  // Cosine swing: -MAX_ANGLE at 0, +MAX_ANGLE at 0.5, -MAX_ANGLE at 1
  const angle = -Math.cos(p * Math.PI * 2) * MAX_ANGLE;
  gsap.set(arm, { rotation: angle, svgOrigin: '140 358' });
  gsap.set(weight, { y: p * WEIGHT_TRAVEL });

  const bpm = Math.round(BPMS[0] + (BPMS[2] - BPMS[0]) * p);
  bpmEl.textContent = `${bpm} BPM`;

  const active = p < 0.28 ? 0 : p < 0.72 ? 1 : 2;
  beatEl.textContent = `${String(active + 1).padStart(2, '0')} / 03`;

  cards.forEach((card) => {
    const idx = Number(card.dataset.card);
    const isActive = idx === active;
    card.classList.toggle('active', isActive);
    gsap.set(card, {
      opacity: isActive ? 1 : 0.34,
      scale: isActive ? 1 : 0.96,
    });
  });

  dots.forEach((dot, i) => dot.classList.toggle('active', i === active));
}

applyState(0);

const proxy = { p: 0 };
gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate() {
    applyState(proxy.p);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
