/**
 * Diagonal wipe with a polygon clip-path.
 *
 * The plate's clip-path is a quad whose slanted right edge travels from off the left of
 * the stage to off the right as the page scrolls; the same progress positions a thin
 * accent bar along the moving edge and eases a slow scale off the photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the wipe lags behind the scroll
const WIPE_START = -45; // percent of stage width where the top of the edge begins
const WIPE_END = 145; // percent of stage width where the top of the edge finishes
const SLANT = 30; // percent of stage width the bottom of the edge leads the top by
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const plate = document.querySelector('[data-plate]');
const img = document.querySelector('[data-img]');
const veil = document.querySelector('[data-veil]');
const edge = document.querySelector('[data-edge]');
const note = document.querySelector('[data-note]');
const readout = document.querySelector('[data-readout]');

const stage = document.querySelector('.stage');
let tilt = 0;

function measure() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  tilt = (Math.atan((SLANT / 100) * width / height) * 180) / Math.PI;
}
measure();
window.addEventListener('resize', measure);

// Smoothstep keeps the blade resting at both ends of the scroll instead of snapping.
const smooth = (p) => p * p * (3 - 2 * p);

function render(progress) {
  const p = smooth(progress);
  const topX = WIPE_START + (WIPE_END - WIPE_START) * p;
  const botX = topX + SLANT;
  plate.style.clipPath = `polygon(${topX}% 0%, ${botX}% 100%, -100% 100%, -100% 0%)`;
  edge.style.transform = `translateX(${((topX + SLANT / 2) / 100) * stage.clientWidth}px) rotate(${tilt}deg)`;
  edge.style.opacity = progress > 0.001 && progress < 0.999 ? 1 : 0;
  img.style.transform = `scale(${1.14 - 0.14 * p})`;
  veil.style.opacity = p;
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
}

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate: (self) => render(self.progress),
});
render(0);

// The caption arrives once the blade has mostly crossed the stage.
gsap.fromTo(
  note,
  { autoAlpha: 0, y: 22 },
  {
    autoAlpha: 1,
    y: 0,
    ease: 'power2.out',
    scrollTrigger: { trigger: track, start: '62% bottom', end: '78% bottom', scrub: SCRUB },
  }
);
