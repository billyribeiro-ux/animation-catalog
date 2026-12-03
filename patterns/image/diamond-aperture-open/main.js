/**
 * Diamond aperture open: a true 45-degree rotated square mask expands smoothly from the center
 * of a widescreen frame on scroll, synced with a crisp SVG reticle and subtle photo settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the aperture lags behind the scroll
const START_FRACTION = 0.24; // initial diamond half-size relative to frame height
const END_OVERSHOOT = 1.06; // multiplier beyond half-perimeter so corners clear cleanly
const PHOTO_SCALE_START = 1.16; // starting zoom of the photograph inside the mask
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const mask = document.querySelector('[data-mask]');
const photo = document.querySelector('[data-photo]');
const svg = document.querySelector('[data-svg]');
const outline = document.querySelector('[data-outline]');
const axisH = document.querySelector('[data-axis-h]');
const axisV = document.querySelector('[data-axis-v]');
const readout = document.querySelector('[data-readout]');
const note = document.querySelector('[data-note]');

const state = { progress: 0 };
let width = 1;
let height = 1;

function measure() {
  width = Math.max(1, plate.clientWidth);
  height = Math.max(1, plate.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  axisH.setAttribute('x1', '0');
  axisH.setAttribute('y1', String(height * 0.5));
  axisH.setAttribute('x2', String(width));
  axisH.setAttribute('y2', String(height * 0.5));
  axisV.setAttribute('x1', String(width * 0.5));
  axisV.setAttribute('y1', '0');
  axisV.setAttribute('x2', String(width * 0.5));
  axisV.setAttribute('y2', String(height));
  render();
}

function render() {
  const p = state.progress;
  const eased = p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
  const cx = width * 0.5;
  const cy = height * 0.5;
  // A 45-degree rotated square covering a rectangle of (width, height) needs radius >= (w + h) / 2.
  const minR = height * START_FRACTION;
  const maxR = (width + height) * 0.5 * END_OVERSHOOT;
  const r = minR + (maxR - minR) * eased;

  const top = `${cx.toFixed(1)}px ${(cy - r).toFixed(1)}px`;
  const right = `${(cx + r).toFixed(1)}px ${cy.toFixed(1)}px`;
  const bottom = `${cx.toFixed(1)}px ${(cy + r).toFixed(1)}px`;
  const left = `${(cx - r).toFixed(1)}px ${cy.toFixed(1)}px`;

  mask.style.clipPath = `polygon(${top}, ${right}, ${bottom}, ${left})`;

  const ringR = r + 10;
  outline.setAttribute(
    'points',
    `${cx},${cy - ringR} ${cx + ringR},${cy} ${cx},${cy + ringR} ${cx - ringR},${cy}`
  );
  outline.setAttribute('opacity', String(Math.max(0, 1 - Math.max(0, (p - 0.72) / 0.28))));

  const guideAlpha = Math.max(0, 1 - p * 1.4);
  axisH.setAttribute('opacity', String(guideAlpha));
  axisV.setAttribute('opacity', String(guideAlpha));

  const scale = PHOTO_SCALE_START + (1 - PHOTO_SCALE_START) * eased;
  photo.style.transform = `scale(${scale.toFixed(4)})`;
  note.style.opacity = String(0.35 + 0.65 * p);
  readout.textContent = `${Math.round(18 + 82 * p)}%`;
}

gsap.set(photo, { scale: PHOTO_SCALE_START });
measure();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);

new ResizeObserver(measure).observe(plate);
