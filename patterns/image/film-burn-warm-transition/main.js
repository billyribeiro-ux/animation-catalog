/**
 * Film burn warm transition.
 *
 * Scroll progress scrubs a single envelope from 0 to 1: two plates crossfade through the center
 * window while layered amber-gold and crimson light-leak plumes bloom with screen blending and
 * subtle warm exposure flare, peaking at 50% and subsiding cleanly by 100%.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the film burn lags behind scroll
const BURN_PEAK = 1.0; // peak opacity multiplier of the amber light-leak bloom at 50%
const CROSSFADE_START = 0.34; // scroll progress where Plate II begins fading in
const CROSSFADE_END = 0.66; // scroll progress where Plate II reaches full opacity
// ---------------------------------------------------------------------------------------------

const plateA = document.querySelector('[data-plate-a]');
const plateB = document.querySelector('[data-plate-b]');
const burnA = document.querySelector('[data-burn-a]');
const burnB = document.querySelector('[data-burn-b]');
const grain = document.querySelector('[data-grain]');
const statusEl = document.querySelector('[data-status]');
const gateEl = document.querySelector('[data-gate]');

const state = { progress: 0 };

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function render() {
  const p = state.progress;

  // Bell curve peaking cleanly at p = 0.5 with zero residual flare at 0 and 1.
  const bell = Math.pow(Math.sin(p * Math.PI), 1.45);
  const tightBell = Math.pow(Math.sin(p * Math.PI), 2.2);
  const cross = smoothstep(CROSSFADE_START, CROSSFADE_END, p);

  plateA.style.opacity = (1 - cross).toFixed(3);
  plateB.style.opacity = cross.toFixed(3);

  // Subtle exposure bloom and gentle gate scale during peak light-leak.
  const bright = 1 + tightBell * 0.28;
  const sat = 1 + bell * 0.35;
  const scaleA = 1 + p * 0.03;
  const scaleB = 1.03 - p * 0.03;
  plateA.style.filter = `brightness(${bright.toFixed(3)}) saturate(${sat.toFixed(3)})`;
  plateB.style.filter = `brightness(${bright.toFixed(3)}) saturate(${sat.toFixed(3)})`;
  plateA.style.transform = `scale(${scaleA.toFixed(4)})`;
  plateB.style.transform = `scale(${scaleB.toFixed(4)})`;

  // Sweep the warm amber plumes diagonally across the frame as they peak.
  const driftX = (p - 0.5) * 28;
  const driftY = Math.sin(p * Math.PI) * -6;
  burnA.style.opacity = (bell * BURN_PEAK).toFixed(3);
  burnA.style.transform = `translate3d(${driftX.toFixed(2)}%, ${driftY.toFixed(2)}%, 0) scale(${(0.94 + bell * 0.16).toFixed(4)})`;

  burnB.style.opacity = (tightBell * 0.9 * BURN_PEAK).toFixed(3);
  burnB.style.transform = `translate3d(${(-driftX * 0.6).toFixed(2)}%, 0, 0)`;

  grain.style.opacity = (0.14 + bell * 0.26).toFixed(3);

  const pct = String(Math.round(p * 100)).padStart(3, '0');
  if (p < 0.22) {
    statusEl.textContent = `PLATE I · ${pct}%`;
    gateEl.textContent = 'KODAK 5219 · FRAME 24A';
  } else if (p > 0.78) {
    statusEl.textContent = `PLATE II · ${pct}%`;
    gateEl.textContent = 'KODAK 5219 · FRAME 25B';
  } else {
    statusEl.textContent = `LIGHT LEAK · ${pct}%`;
    gateEl.textContent = 'KODAK 5219 · SPLICE BURN';
  }
}

render();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
