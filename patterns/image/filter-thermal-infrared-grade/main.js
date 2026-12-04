/**
 * Thermal infrared grade. An SVG filter chain remaps the photograph: an feColorMatrix
 * collapses the image to boosted luminance, an feComponentTransfer with five-stop tables
 * pushes that luminance along a false-colour thermal ramp, and a blurred copy blended back
 * over the grade makes hot regions glow. Scroll progress interpolates every primitive from
 * identity to full thermal, so the photograph cools and heats as you move through the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 1.35; // luminance gain before the palette lookup
const PALETTE = {
  // Five stops along the ramp: dark indigo, violet, crimson, orange, pale yellow
  R: [0.02, 0.32, 0.75, 0.97, 0.99],
  G: [0.01, 0.05, 0.2, 0.46, 0.96],
  B: [0.14, 0.52, 0.36, 0.06, 0.68],
};
const GLOW = 10; // max blur radius of the hot-spot bloom, px
const GLOW_SHARE = 0.45; // how much of the final frame the bloom contributes
const COLD = 18; // degrees at zero grade
const HOT = 941; // degrees at full grade
// ---------------------------------------------------------------------------------------------

const matrixEl = document.querySelector('[data-matrix]');
const funcs = {
  R: document.querySelector('[data-func-r]'),
  G: document.querySelector('[data-func-g]'),
  B: document.querySelector('[data-func-b]'),
};
const blurEl = document.querySelector('[data-blur]');
const mixEl = document.querySelector('[data-mix]');
const gradeEl = document.querySelector('[data-grade]');
const tempEl = document.querySelector('[data-temp]');
const markerEl = document.querySelector('[data-marker]');

const LUMA = [0.3, 0.59, 0.11];
const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const ROW = [...LUMA.map((v) => v * GAIN), 0, 0];
const TARGET = [...ROW, ...ROW, ...ROW, 0, 0, 0, 1, 0];
const LINEAR = [0, 0.25, 0.5, 0.75, 1];

const apply = (p) => {
  matrixEl.setAttribute('values', IDENTITY.map((v, i) => (v + (TARGET[i] - v) * p).toFixed(4)).join(' '));
  for (const channel of ['R', 'G', 'B']) {
    const table = LINEAR.map((v, i) => v + (PALETTE[channel][i] - v) * p);
    funcs[channel].setAttribute('tableValues', table.map((n) => n.toFixed(4)).join(' '));
  }
  blurEl.setAttribute('stdDeviation', (GLOW * p).toFixed(2));
  mixEl.setAttribute('k2', (1 - GLOW_SHARE * p).toFixed(3));
  mixEl.setAttribute('k3', (GLOW_SHARE * p).toFixed(3));
  gradeEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  tempEl.textContent = `${Math.round(COLD + p * (HOT - COLD))}\u00b0C peak`;
  markerEl.style.left = `${(p * 100).toFixed(2)}%`;
};

apply(0);

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    apply(self.progress);
  },
});
