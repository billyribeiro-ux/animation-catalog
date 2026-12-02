/**
 * Scrubbed SVG filters. Scroll eases a progress value through a filter chain applied to a
 * full-bleed photograph: feGaussianBlur sharpens, feColorMatrix hueRotate unwinds and
 * saturate returns, while a mono readout prints each primitive's live value.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the bath lags behind the scroll
const MAX_BLUR = 26; // starting stdDeviation of the Gaussian blur, px
const HUE_SWEEP = 150; // degrees of hueRotate at the top of the page
const SAT_MIN = 0.15; // saturate value at the top of the page
// ---------------------------------------------------------------------------------------------

const state = { p: 0 };
const blurNode = document.querySelector('[data-blur]');
const hueNode = document.querySelector('[data-hue]');
const satNode = document.querySelector('[data-sat]');
const bars = {
  blur: document.querySelector('[data-bar-blur]'),
  hue: document.querySelector('[data-bar-hue]'),
  sat: document.querySelector('[data-bar-sat]'),
};
const values = {
  blur: document.querySelector('[data-val-blur]'),
  hue: document.querySelector('[data-val-hue]'),
  sat: document.querySelector('[data-val-sat]'),
};
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillBar, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

const captions = [...document.querySelectorAll('[data-caption]')];
const stops = [0, 0.5, 1];
captions.forEach((caption, index) => {
  const first = index === 0;
  const last = index === captions.length - 1;
  if (!first) timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, stops[index] - 0.14);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -8, duration: 0.06, ease: 'power2.in' }, stops[index] + 0.14);
});

let applied = { blur: -1, hue: -1, sat: -1 };
const frame = () => {
  const p = state.p;
  const blur = MAX_BLUR * Math.pow(1 - p, 1.6);
  const hue = HUE_SWEEP * (1 - p);
  const sat = SAT_MIN + (1 - SAT_MIN) * p;
  if (
    Math.abs(blur - applied.blur) > 0.05 ||
    Math.abs(hue - applied.hue) > 0.05 ||
    Math.abs(sat - applied.sat) > 0.002
  ) {
    applied = { blur, hue, sat };
    blurNode.setAttribute('stdDeviation', blur.toFixed(2));
    hueNode.setAttribute('values', hue.toFixed(1));
    satNode.setAttribute('values', sat.toFixed(3));
    bars.blur.style.transform = `scaleX(${(blur / MAX_BLUR).toFixed(3)})`;
    bars.hue.style.transform = `scaleX(${(hue / HUE_SWEEP).toFixed(3)})`;
    bars.sat.style.transform = `scaleX(${((sat - SAT_MIN) / (1 - SAT_MIN)).toFixed(3)})`;
    values.blur.textContent = `${blur.toFixed(1)} px`;
    values.hue.textContent = `${hue.toFixed(0)}°`;
    values.sat.textContent = sat.toFixed(2);
  }
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
