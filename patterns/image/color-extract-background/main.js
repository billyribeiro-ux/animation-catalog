/**
 * Colour-extracted background. Each print is sampled into a tiny canvas and its dominant
 * colour becomes a full-page tint. Scroll decides which print is on show, crossfades the
 * tints and moves the text colour with the tint's luminance.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLE = [32, 20]; // px size of the canvas each print is sampled into
const WASH = 0.14; // share of grey mixed into the sampled colour, to keep tints muted
const LIGHT = [0.52, 0.64]; // lightness range for a light wall
const DARK = 0.24; // lightness of a dark wall
const DARK_BELOW = 0.38; // a print darker than this lightness turns the room dark
const REACH = 0.75; // viewports either side of centre within which a print still tints the page
const FADE = 0.6; // seconds a tint takes to catch up with the scroll
const INK = [23, 21, 15]; // text colour on a light tint
const PAPER = [248, 244, 234]; // text colour on a dark tint
// ---------------------------------------------------------------------------------------------

const plates = gsap.utils.toArray('[data-plate]');
const layers = gsap.utils.toArray('[data-tint]');
const chip = document.querySelector('[data-chip]');
const hex = document.querySelector('[data-hex]');
const count = document.querySelector('[data-count]');
const clamp = gsap.utils.clamp(0, 1);
const luma = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

// The heaviest colour bucket of a down-scaled copy of the picture; saturated pixels weigh more.
const dominant = (image) => {
  const [width, height] = SAMPLE;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const data = context.getImageData(0, 0, width, height).data;
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const high = Math.max(data[i], data[i + 1], data[i + 2]);
    const weight = 0.15 + (high - Math.min(data[i], data[i + 1], data[i + 2])) / high;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bucket = buckets.get(key) ?? [0, 0, 0, 0];
    bucket[0] += data[i] * weight;
    bucket[1] += data[i + 1] * weight;
    bucket[2] += data[i + 2] * weight;
    bucket[3] += weight;
    buckets.set(key, bucket);
  }
  const [r, g, b, total] = [...buckets.values()].sort((a, b) => b[3] - a[3])[0];
  return [r / total, g / total, b / total];
};

// Every tint is pushed to a light wall or a dark one, never a muddy middle, then washed with grey.
const tune = ([r, g, b]) => {
  const level = luma([r, g, b]);
  const target = level < DARK_BELOW ? DARK : gsap.utils.clamp(LIGHT[0], LIGHT[1], level);
  const toward = level > target ? (value) => value * (target / level) : (value) => value + (255 - value) * ((target - level) / (1 - level));
  const toned = [r, g, b].map(toward);
  const grey = luma(toned);
  return toned.map((value) => Math.round(value + (grey - value) * WASH));
};

const tints = await Promise.all(
  plates.map(async (plate) => {
    const image = plate.querySelector('img');
    try {
      await image.decode();
      return tune(dominant(image));
    } catch {
      return plate.dataset.fallback.split(' ').map(Number);
    }
  }),
);
tints.forEach((tint, at) => layers[at].style.setProperty('--tint', `rgb(${tint.join(' ')})`));

const fade = layers.map((layer) => gsap.quickTo(layer, 'opacity', { duration: FADE, ease: 'power1.out' }));
let showing = -1;

const update = () => {
  const middle = window.innerHeight / 2;
  const reach = window.innerHeight * REACH;
  const weights = plates.map((plate) => {
    const box = plate.getBoundingClientRect();
    return clamp(1 - Math.abs(box.top + box.height / 2 - middle) / reach);
  });
  const total = weights.reduce((sum, value) => sum + value, 0) || 1;
  weights.forEach((weight, at) => fade[at](weight / total));
  const blend = [0, 1, 2].map((channel) => weights.reduce((sum, weight, at) => sum + tints[at][channel] * (weight / total), 0));
  // Ink on a light wall, paper on a dark one, blended through the mid tones.
  const light = clamp((luma(blend) - 0.36) / 0.08);
  const foreground = INK.map((value, channel) => Math.round(value + (PAPER[channel] - value) * (1 - light)));
  document.documentElement.style.setProperty('--fg', `rgb(${foreground.join(' ')})`);
  const at = weights.indexOf(Math.max(...weights));
  if (at !== showing) {
    showing = at;
    hex.textContent = `#${tints[at].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    chip.style.background = `rgb(${tints[at].join(' ')})`;
    count.textContent = String(at + 1).padStart(2, '0');
  }
};

ScrollTrigger.create({ trigger: document.body, start: 'top top', end: 'bottom bottom', onUpdate: update, onRefresh: update });
update();
