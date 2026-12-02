/**
 * Body weight scroll: the variable-font weight of the body copy and the display type is a
 * direct function of scroll progress. One ScrollTrigger reads the progress of the article and
 * writes font-weight onto each text block; nothing else on the page moves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WEIGHT_FROM = 300; // body text weight at the top of the page
const WEIGHT_TO = 640; // body text weight at the end of the scroll
const DISPLAY_FROM = 200; // headline and pull quote weight at the top
const DISPLAY_TO = 900; // headline and pull quote weight at the end
// ---------------------------------------------------------------------------------------------

const bodyEls = gsap.utils.toArray('[data-weight]');
const displayEls = gsap.utils.toArray('[data-display]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

let lastBody = -1;
let lastDisplay = -1;

function apply(progress) {
  const bodyWeight = Math.round(WEIGHT_FROM + (WEIGHT_TO - WEIGHT_FROM) * progress);
  const displayWeight = Math.round(DISPLAY_FROM + (DISPLAY_TO - DISPLAY_FROM) * progress);
  if (bodyWeight !== lastBody) {
    for (const el of bodyEls) el.style.fontWeight = bodyWeight;
    lastBody = bodyWeight;
  }
  if (displayWeight !== lastDisplay) {
    for (const el of displayEls) el.style.fontWeight = displayWeight;
    lastDisplay = displayWeight;
  }
  readout.textContent = String(bodyWeight).padStart(3, '0');
  gsap.set(fill, { scaleX: progress });
}

ScrollTrigger.create({
  trigger: '.article',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    apply(self.progress);
  },
});

apply(0);
