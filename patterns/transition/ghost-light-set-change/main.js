/**
 * Ghost light set change. House to blackout on click: the old set's pieces shrink away into
 * the dark, a single ghost light fades up centre stage, then the new set's pieces slide in
 * from the wings around the lamp, each finding its amber spike mark on the floor. The set
 * change ritual, one bulb keeping watch. Second click resets to Act I.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_STAGGER = 0.035; // seconds between old pieces shrinking away
const OUT_DUR = 0.3;       // seconds for one piece to shrink into the dark
const GHOST_AT = 0.14;     // seconds, the ghost light fades up
const NIGHT_BASE = 0.4;    // seconds, sky starts turning to moonlight
const SPIKE_AT = 0.5;      // seconds, spike marks appear
const IN_BASE = 0.55;      // seconds, the first new piece slides in
const IN_STAGGER = 0.05;   // seconds between new pieces
const IN_DUR = 0.34;       // seconds for one piece to find its mark
const WING = 0.46;         // fraction of the viewport a piece waits off-stage
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('[data-sky]');
const floor = document.querySelector('[data-floor]');
const ghost = document.querySelector('[data-ghost]');
const glow = document.querySelector('[data-glow]');
const showA = document.querySelector('[data-show-a]');
const showB = document.querySelector('[data-show-b]');
const outPieces = [...document.querySelectorAll('[data-out]')];
const inPieces = [...document.querySelectorAll('[data-in]')];
const spikes = [...document.querySelectorAll('[data-spike]')];
const button = document.querySelector('[data-action]');

const wingX = (el) => (parseFloat(el.dataset.dir || '1') || 1) * window.innerWidth * WING;
gsap.set(inPieces, { x: (i, el) => wingX(el), autoAlpha: 0 });
gsap.set(outPieces, { transformOrigin: '50% 100%' });
gsap.set(glow, { scale: 0.5 });

let busy = false;
let forward = true;

function pass() {
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Begin the set change' : 'Reset to Act I';
    },
  });
  if (forward) {
    tl.to(sky, { backgroundColor: '#05070c', duration: 0.32, ease: 'power2.inOut' }, 0);
    tl.to(floor, { backgroundColor: '#0a1018', duration: 0.32, ease: 'power2.inOut' }, 0);
    tl.to(showA, { autoAlpha: 0, y: -14, duration: 0.26, ease: 'power2.in' }, 0.04);
    tl.to(outPieces, { scale: 0.25, y: 26, autoAlpha: 0, duration: OUT_DUR, ease: 'power2.in', stagger: OUT_STAGGER }, 0.02);
    tl.set(ghost, { autoAlpha: 1 }, GHOST_AT);
    tl.to(glow, { scale: 1, duration: 0.5, ease: 'power2.out' }, GHOST_AT);
    tl.to(sky, { backgroundColor: '#0a1424', duration: 0.5, ease: 'power2.inOut' }, NIGHT_BASE);
    tl.to(floor, { backgroundColor: '#0d1728', duration: 0.5, ease: 'power2.inOut' }, NIGHT_BASE);
    tl.to(spikes, { opacity: 0.9, duration: 0.16, stagger: 0.04 }, SPIKE_AT);
    tl.to(inPieces, { x: 0, autoAlpha: 1, duration: IN_DUR, ease: 'power3.out', stagger: IN_STAGGER }, IN_BASE);
    tl.set(showB, { autoAlpha: 1 }, 0.8);
    tl.fromTo(showB, { y: 14 }, { y: 0, duration: 0.3, ease: 'power2.out' }, 0.8);
    tl.fromTo('.moon', { scale: 0.94 }, { scale: 1, duration: 0.4, ease: 'power2.out' }, 0.9);
  } else {
    tl.to(inPieces, { x: (i, el) => wingX(el), autoAlpha: 0, duration: 0.3, ease: 'power2.in', stagger: 0.035 }, 0);
    tl.to(spikes, { opacity: 0, duration: 0.2, stagger: 0.03 }, 0.05);
    tl.to(showB, { autoAlpha: 0, y: -10, duration: 0.24, ease: 'power2.in' }, 0.05);
    tl.to(sky, { backgroundColor: '#05070c', duration: 0.3 }, 0.2);
    tl.to(sky, { backgroundColor: '#33242b', duration: 0.5, ease: 'power2.inOut' }, 0.62);
    tl.to(floor, { backgroundColor: '#1d1418', duration: 0.5, ease: 'power2.inOut' }, 0.62);
    tl.to(glow, { scale: 0.5, duration: 0.4, ease: 'power2.in' }, 0.72);
    tl.set(ghost, { autoAlpha: 0 }, 1.05);
    tl.fromTo(showA, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.8);
    tl.fromTo(outPieces, { scale: 0.25, y: 26, autoAlpha: 0 }, { scale: 1, y: 0, autoAlpha: 1, duration: 0.36, ease: 'power3.out', stagger: OUT_STAGGER }, 0.62);
  }
}

button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  gsap.set(showA, { clearProps: 'transform' });
  pass();
});
