/**
 * Crossfade sequence: a fixed frame stacks the pictures. One scrubbed timeline fades each
 * picture in over the previous one, a slot at a time, while it settles from a slight zoom. The
 * counter, title, index list and tick row are synced from the timeline's own time.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the dissolve lags behind the scroll
const ZOOM_FROM = 1.07; // scale a picture starts at as it fades in; it settles to 1
const SETTLE = 1.5; // slots a picture takes to settle
const LEAD = 1; // slots the first picture holds before the first dissolve
const TAIL = 0.7; // slots the last picture holds after the final dissolve
const WORKS = [
  ['Mesh', '2018 · Pigment on paper'],
  ['Arcs', '2019 · Screen print'],
  ['Stripes', '2020 · Woven cotton'],
  ['Dots', '2021 · Risograph'],
  ['Dunes', '2022 · Gouache'],
  ['Glitch', '2023 · Digital print'],
  ['Circles', '2024 · Ink on mylar'],
  ['Mosaic', '2025 · Ceramic tile'],
];
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const pictures = [...frame.querySelectorAll('img')];
const count = document.querySelector('[data-count]');
const title = document.querySelector('[data-title]');
const meta = document.querySelector('[data-meta]');
const rows = [...document.querySelectorAll('[data-index] li')];
const ticks = [...document.querySelectorAll('[data-ticks] i')];

let shown = 0;

function sync(at) {
  const index = Math.max(0, Math.min(pictures.length - 1, Math.round(at - LEAD)));
  if (index === shown) return;
  shown = index;
  count.textContent = String(index + 1).padStart(2, '0');
  title.textContent = WORKS[index][0];
  meta.textContent = WORKS[index][1];
  rows.forEach((row, i) => row.classList.toggle('is-on', i === index));
  ticks.forEach((tick, i) => tick.classList.toggle('is-on', i <= index));
}

// Wait for every picture before the first dissolve can be reached.
const loaded = pictures.map((picture) => (picture.complete ? null : new Promise((resolve) => (picture.onload = picture.onerror = resolve))));
Promise.all(loaded).then(() => {
  const pad = { value: 0 };
  const timeline = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate() {
      sync(timeline.time());
    },
  });

  timeline.to(pad, { value: 1, duration: LEAD }, 0);
  pictures.slice(1).forEach((picture, index) => {
    const at = LEAD + index; // the slot in which this picture fades in
    timeline.to(picture, { autoAlpha: 1 }, at);
    timeline.fromTo(picture, { scale: ZOOM_FROM }, { scale: 1, duration: SETTLE }, at);
  });
  const settled = LEAD + pictures.length - 1 + SETTLE - 1;
  timeline.to(pad, { value: 2, duration: TAIL }, settled);
  sync(0);
});
