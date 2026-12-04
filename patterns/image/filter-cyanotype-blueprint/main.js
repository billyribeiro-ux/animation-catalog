/**
 * Cyanotype blueprint. The photograph sits on a sensitized plate as blank paper: an SVG
 * feColorMatrix collapses it to luminance and five-stop feComponentTransfer tables map
 * that luminance onto a Prussian-blue ramp. Scroll interpolates every table stop from flat
 * paper tone to the final cyanotype curve, while a wet sheen dries away, so the print
 * appears to develop in the wash as you move down the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 1.15; // luminance gain before the tone lookup
const RAMP = {
  // Five stops: near-black navy, deep Prussian, mid blue, powder, pale paper-blue
  R: [0.04, 0.07, 0.12, 0.49, 0.85],
  G: [0.09, 0.21, 0.36, 0.67, 0.91],
  B: [0.15, 0.38, 0.58, 0.8, 0.95],
};
const PAPER = { R: 0.894, G: 0.918, B: 0.941 }; // the sensitized plate before exposure
const WASH_MAX = 0.55; // wet sheen strength at the start of development
// ---------------------------------------------------------------------------------------------

const matrixEl = document.querySelector('[data-matrix]');
const funcs = {
  R: document.querySelector('[data-func-r]'),
  G: document.querySelector('[data-func-g]'),
  B: document.querySelector('[data-func-b]'),
};
const washEl = document.querySelector('[data-wash]');
const devEl = document.querySelector('[data-dev]');

const LUMA = [0.3, 0.59, 0.11];
const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
const ROW = [...LUMA.map((v) => v * GAIN), 0, 0];
const TARGET = [...ROW, ...ROW, ...ROW, 0, 0, 0, 1, 0];

const apply = (p) => {
  matrixEl.setAttribute('values', IDENTITY.map((v, i) => (v + (TARGET[i] - v) * p).toFixed(4)).join(' '));
  for (const channel of ['R', 'G', 'B']) {
    const flat = PAPER[channel];
    const table = RAMP[channel].map((stop) => flat + (stop - flat) * p);
    funcs[channel].setAttribute('tableValues', table.map((n) => n.toFixed(4)).join(' '));
  }
  washEl.style.opacity = ((1 - p) * WASH_MAX).toFixed(3);
  devEl.textContent = `DEV ${String(Math.round(p * 100)).padStart(3, '0')}%`;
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
