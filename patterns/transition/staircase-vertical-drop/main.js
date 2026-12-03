/**
 * Staircase vertical drop: eight staggered vertical columns drop from the top edge in a
 * cascading curtain, swap the view at full coverage, and exit downward in the same order.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 8; // vertical columns forming the staircase cascade
const PHASE_DURATION = 0.62; // seconds for each column to enter or exit
const STAGGER = 0.085; // seconds between adjacent columns
const EASE_IN = 'power3.inOut'; // arrival curve for the drop from top
const EASE_OUT = 'power3.inOut'; // departure curve exiting downward
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const curtain = document.querySelector('[data-curtain]');
const topbar = document.querySelector('[data-topbar]');
const statusLabel = document.querySelector('[data-status]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const META = [
  { dark: false, bg: '#f5f0e6', status: 'Program 01 / 02', label: 'Next Program', accent: '#d9411e' },
  { dark: true, bg: '#0d111a', status: 'Program 02 / 02', label: 'Return to Program 01', accent: '#b8f244' },
];

const SHADES = ['#12151e', '#161a24', '#1a1f2b', '#1e2432', '#1a1f2b', '#161a24', '#131720', '#0f121a'];

curtain.style.gridTemplateColumns = `repeat(${COLUMN_COUNT}, 1fr)`;
const cols = [];
for (let i = 0; i < COLUMN_COUNT; i++) {
  const col = document.createElement('div');
  col.className = 'col';
  col.style.background = SHADES[i % SHADES.length];
  col.innerHTML = `<span class="col__num">${String(i + 1).padStart(2, '0')}</span>`;
  curtain.appendChild(col);
  cols.push(col);
}
gsap.set(cols, { yPercent: -102 });

let active = 0;
let busy = false;

function runCascade() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;
  const nextPhoto = views[to].querySelector('[data-photo]');
  const nextCopy = views[to].querySelector('[data-copy]');

  cols.forEach((col) => col.style.setProperty('--col-accent', META[to].accent));
  gsap.set(cols, { yPercent: -102 });

  const swapAt = PHASE_DURATION + (COLUMN_COUNT - 1) * STAGGER;
  const tl = gsap.timeline({
    onComplete() {
      active = to;
      busy = false;
      gsap.set(cols, { yPercent: -102 });
    },
  });

  tl.to(cols, {
    yPercent: 0,
    duration: PHASE_DURATION,
    stagger: STAGGER,
    ease: EASE_IN,
  }, 0);

  tl.call(() => {
    views[from].classList.remove('is-active');
    views[to].classList.add('is-active');
    document.documentElement.style.background = META[to].bg;
    document.body.style.background = META[to].bg;
    topbar.classList.toggle('is-dark', META[to].dark);
    trigger.classList.toggle('is-dark', META[to].dark);
    statusLabel.textContent = META[to].status;
    triggerLabel.textContent = META[to].label;
    gsap.set(nextPhoto, { scale: 1.07 });
    gsap.set(nextCopy, { y: 24, opacity: 0.25 });
  }, [], swapAt);

  tl.to(cols, {
    yPercent: 102,
    duration: PHASE_DURATION,
    stagger: STAGGER,
    ease: EASE_OUT,
  }, swapAt + 0.02);

  tl.to(nextPhoto, {
    scale: 1,
    duration: PHASE_DURATION + (COLUMN_COUNT - 1) * STAGGER,
    ease: 'power2.out',
  }, swapAt + 0.04);

  tl.to(nextCopy, {
    y: 0,
    opacity: 1,
    duration: 0.75,
    ease: 'power3.out',
  }, swapAt + 0.14);
}

trigger.addEventListener('click', runCascade);
