/**
 * Bar equalizer wipe: sixteen narrow vertical bars rise from the bottom edge with staggered
 * equalizer delays until all bands reach full viewport height, swap the view underneath, and
 * then drop away in a cascading rhythm.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 16; // number of vertical equalizer columns across the viewport
const RISE_DURATION = 0.32; // seconds each bar takes to rise to full height
const DROP_DURATION = 0.32; // seconds each bar takes to drop back to zero
const MAX_STAGGER = 0.24; // seconds spread across the staggered equalizer wave
const HOLD_BEAT = 0.03; // short pause at peak coverage while the view swaps
const RISE_EASE = 'power2.inOut'; // bar rise easing
const DROP_EASE = 'power2.inOut'; // bar drop easing
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

// Equalizer-style staggered phase curve (deterministic wave across the 16 bands).
const riseDelays = [];
const dropDelays = [];
const bars = [];

for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'eq-bar';
  curtain.appendChild(bar);
  bars.push(bar);

  const norm = i / (BAR_COUNT - 1);
  // Multi-harmonic equalizer profile so adjacent bars crest at varied heights.
  const wave = 0.5 + 0.35 * Math.sin(norm * Math.PI * 3.1 + 0.4) + 0.15 * Math.cos(norm * Math.PI * 6.4);
  riseDelays.push(Math.max(0, Math.min(1, wave)) * MAX_STAGGER);
  dropDelays.push((1 - Math.max(0, Math.min(1, wave))) * MAX_STAGGER);
}

gsap.set(bars, { scaleY: 0 });

const labels = ['Switch to Side B', 'Switch to Side A'];
let current = 0;
let activeTimeline = null;

function setActive(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = labels[index];
}

function runEqualizerWipe() {
  if (activeTimeline) activeTimeline.kill();

  const next = current === 0 ? 1 : 0;
  gsap.set(bars, { scaleY: 0 });

  const swapAt = RISE_DURATION + MAX_STAGGER + HOLD_BEAT * 0.5;
  const dropStart = RISE_DURATION + MAX_STAGGER + HOLD_BEAT;

  activeTimeline = gsap.timeline({
    onComplete() {
      activeTimeline = null;
    },
  });

  // Phase 1: sixteen bars rise from the bottom at staggered equalizer heights.
  bars.forEach((bar, i) => {
    activeTimeline.to(
      bar,
      { scaleY: 1, duration: RISE_DURATION, ease: RISE_EASE },
      riseDelays[i],
    );
  });

  // Swap the underlying view once all bars have risen to full coverage.
  activeTimeline.call(
    () => {
      current = next;
      setActive(current);
    },
    null,
    swapAt,
  );

  // Phase 2: sixteen bars drop back toward the bottom edge in inverted wave order.
  bars.forEach((bar, i) => {
    activeTimeline.to(
      bar,
      { scaleY: 0, duration: DROP_DURATION, ease: DROP_EASE },
      dropStart + dropDelays[i],
    );
  });
}

trigger.addEventListener('click', runEqualizerWipe);
