/**
 * Staggered pill bars wipe transition.
 * Seven rounded horizontal capsules sweep across the viewport at staggered offsets and slightly
 * varied speeds, covering the stage at the midpoint to swap between two editorial views.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 7;
const BASE_DURATION = 1.65; // seconds for a pill bar to cross the viewport
const STAGGER = 0.06; // seconds between successive pill bars
const COLORS = ['#1a2232', '#e05a33', '#1a2232', '#26344b', '#e05a33', '#1a2232', '#26344b'];
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-pills]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('div');
  bar.className = 'pill';
  bar.style.background = COLORS[i % COLORS.length];
  gsap.set(bar, { xPercent: 105 });
  container.appendChild(bar);
  bars.push(bar);
}

let active = 0;
let busy = false;

function swap() {
  if (busy) return;
  busy = true;

  const next = (active + 1) % views.length;
  const speeds = [1.0, 0.92, 1.06, 0.95, 1.04, 0.9, 1.02];

  const tl = gsap.timeline({
    onComplete() {
      active = next;
      gsap.set(bars, { xPercent: 105 });
      trigger.textContent = active === 0 ? 'Sweep Pill Bars' : 'Sweep Back';
      busy = false;
    },
  });

  bars.forEach((bar, i) => {
    tl.fromTo(
      bar,
      { xPercent: 105 },
      { xPercent: -105, duration: BASE_DURATION * speeds[i % speeds.length], ease: 'power2.inOut' },
      i * STAGGER,
    );
  });

  tl.add(() => {
    views[active].style.zIndex = '1';
    views[next].style.zIndex = '2';
  }, BASE_DURATION * 0.52 + ((BAR_COUNT - 1) * STAGGER) * 0.45);
}

trigger.addEventListener('click', swap);
