/**
 * Glitch block mosaic cut: rectangular glitch blocks flash across the viewport in a stepped
 * digital burst while scene A snaps cleanly into scene B at midpoint.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOCK_COUNT = 22; // number of rectangular mosaic glitch blocks
const BURST_DURATION = 1.8; // total seconds of the glitch mosaic burst
const COLORS = ['#00d4ff', '#e11d48', '#141821', '#f2f0ea', '#ffbe0b'];
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const mosaic = document.querySelector('[data-mosaic]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

// Deterministic pseudo-random generator for reproducible mosaic layout.
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const blocks = [];
for (let i = 0; i < BLOCK_COUNT; i++) {
  const el = document.createElement('div');
  el.className = 'block';
  const w = 10 + rand() * 28;
  const h = 4 + rand() * 14;
  el.style.left = `${rand() * (100 - w)}%`;
  el.style.top = `${rand() * (100 - h)}%`;
  el.style.width = `${w}%`;
  el.style.height = `${h}%`;
  el.style.background = COLORS[i % COLORS.length];
  mosaic.appendChild(el);
  blocks.push({ el, start: rand() * 0.45, hold: 0.45 + rand() * 0.55, shift: (rand() - 0.5) * 40 });
}

let current = 0;
let busy = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0 });

function cut() {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  trigger.textContent = next === 1 ? 'Return to CH 01' : 'Trigger Glitch Cut';
  status.textContent = next === 1 ? 'CH 02' : 'CH 01';

  const tl = gsap.timeline({
    onComplete: () => {
      current = next;
      busy = false;
    },
  });

  blocks.forEach(({ el, start, hold, shift }) => {
    const tIn = start * BURST_DURATION * 0.6;
    const tOut = Math.min(BURST_DURATION - 0.08, tIn + hold * BURST_DURATION * 0.65);
    tl.set(el, { opacity: 0.92, x: shift }, tIn)
      .set(el, { x: -shift * 0.6 }, (tIn + tOut) * 0.5)
      .set(el, { opacity: 0, x: 0 }, tOut);
  });

  // Snap scenes cleanly at the densest point of the mosaic burst.
  tl.add(() => {
    gsap.set(scenes[current], { zIndex: 1, autoAlpha: 0 });
    gsap.set(scenes[next], { zIndex: 2, autoAlpha: 1 });
  }, BURST_DURATION * 0.48);

  tl.set(blocks.map((b) => b.el), { opacity: 0, x: 0 }, BURST_DURATION);
}

trigger.addEventListener('click', cut);
