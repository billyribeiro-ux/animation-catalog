/**
 * Letterbox cinema open. A pinned theatre holds the photograph in a window whose width and
 * aspect ratio are both scrubbed by scroll: the black letterbox bars (their height is always
 * exactly half of the leftover viewport) retract while the academy framing widens into
 * full-width cinemascope, and the still inside drifts from a tight crop out to its edges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_WIDTH = 0.46; // window width as a fraction of the viewport at the top
const START_RATIO = 1.325; // academy aspect at the top of the section
const END_RATIO = 2.39; // cinemascope aspect at the bottom
const MAX_HEIGHT = 0.84; // the window never grows past this share of the viewport height
const SCRUB = 0.6; // seconds the window lags behind the scroll
// ---------------------------------------------------------------------------------------------

const win = document.querySelector('[data-win]');
const still = document.querySelector('[data-still]');
const barTop = document.querySelector('[data-bar-top]');
const barBottom = document.querySelector('[data-bar-bottom]');
const ratioEl = document.querySelector('[data-ratio]');
const tagEl = document.querySelector('[data-tag]');
const tcEl = document.querySelector('[data-tc]');
const fill = document.querySelector('[data-fill]');

const view = { wf: START_WIDTH, ratio: START_RATIO };

function apply() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.round(view.wf * vw);
  let h = w / view.ratio;
  if (h > vh * MAX_HEIGHT) h = vh * MAX_HEIGHT;
  h = Math.round(h);
  win.style.width = `${w}px`;
  win.style.height = `${h}px`;
  const bar = Math.round((vh - h) / 2);
  barTop.style.height = `${bar}px`;
  barBottom.style.height = `${bar}px`;
  ratioEl.textContent = `${view.ratio.toFixed(2)} : 1`;
  tagEl.textContent = view.ratio > 2.2 ? 'SCOPE' : view.ratio > 1.65 ? 'WIDESCREEN' : 'ACADEMY';
}

function timecode(p) {
  const total = 96 + Math.round(p * 216); // 24 fps frames across the section
  const ff = total % 24;
  const ss = Math.floor(total / 24) % 60;
  const mm = Math.floor(total / (24 * 60));
  return `01:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
}

gsap.set(still, { scale: 1.16, xPercent: -4 });
apply();

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      apply();
      tcEl.textContent = timecode(self.progress);
      fill.style.transform = `scaleX(${self.progress})`;
    },
  },
});
timeline.to(view, { wf: 1, ratio: END_RATIO, onUpdate: apply }, 0);
timeline.to(still, { scale: 1.04, xPercent: 0, ease: 'power1.out' }, 0);

window.addEventListener('resize', apply);
