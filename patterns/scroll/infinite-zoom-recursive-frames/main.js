/**
 * Infinite zoom through recursive framed scenes (a Droste effect).
 *
 * Seven identical-scale frames sit nested at the centre. Scroll advances a depth value;
 * every frame's scale is K^(-raw) where raw is its index minus the depth, so the whole
 * stack grows continuously — the frame you are "walking into" swells past the viewport and
 * fades just as the next one reaches full size, and because the stack is finite the frames
 * that emerge tiny at the centre keep the zoom alive for the whole scroll range.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAMES = 7; // nested frames in the stack
const K = 1.9; // scale factor passed per depth step
const DEPTHS = 3.4; // depth steps travelled across the scroll range
const SCRUB = 1.1; // seconds the zoom lags behind the scroll
// ---------------------------------------------------------------------------------------------

const PLATES = [
  ['Plate I', 'Threshold', 'abstract-01'],
  ['Plate II', 'Vestibule', 'abstract-02'],
  ['Plate III', 'The Small Hours', 'abstract-03'],
  ['Plate IV', 'Cabinet of Clouds', 'abstract-04'],
  ['Plate V', 'Interior with Echo', 'abstract-05'],
  ['Plate VI', 'The Long Gallery', 'abstract-06'],
  ['Plate VII', 'The Deepest Room', 'abstract-07'],
];

const host = document.querySelector('[data-frames]');
const depth = document.querySelector('[data-depth]');
const copy = document.querySelector('.copy');
const frames = PLATES.map(([no, title, asset]) => {
  const figure = document.createElement('figure');
  figure.className = 'frame';
  figure.innerHTML = `<span class="gilt"></span><span class="mat"></span><img src="/assets/${asset}.jpg" alt="" /><span class="plaque">${no} — ${title}</span>`;
  host.appendChild(figure);
  return figure;
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const state = { t: 0 };

function layout() {
  for (let i = 0; i < FRAMES; i++) {
    const raw = i - state.t;
    const scale = Math.pow(K, -raw);
    const el = frames[i];
    if (raw > FRAMES - 1.2 || raw < -1.35) {
      el.style.visibility = 'hidden';
      continue;
    }
    const fadeIn = clamp01((FRAMES - 1.6 - raw) / 1.0);
    const fadeOut = clamp01((raw + 1.25) / 0.55);
    const op = Math.min(fadeIn, fadeOut);
    el.style.visibility = op <= 0.01 ? 'hidden' : 'visible';
    el.style.opacity = op.toFixed(3);
    el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
  }
  depth.textContent = `×${Math.pow(K, state.t).toFixed(1)}`;
  // the intro copy belongs to the outermost wall; let it go as the walk-in begins
  copy.style.opacity = clamp01(1 - state.t / 0.9).toFixed(3);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.t = self.progress * DEPTHS;
      layout();
    },
  },
});
timeline.to(state, { t: DEPTHS, ease: 'none', duration: 1 }, 0);

layout();
