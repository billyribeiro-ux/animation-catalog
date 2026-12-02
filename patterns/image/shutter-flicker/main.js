/**
 * Camera shutter flicker transition.
 * Clicking the shutter release closes two mechanical curtain blades, fires a rapid exposure
 * flash with micro-jitter flicker, swaps the photograph while occluded, and opens back to
 * the new frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHUTTER_DURATION = 0.72; // total seconds for the shutter flicker and swap
const FLASH_PEAK = 0.85; // peak opacity of the exposure flash
const JITTER_PX = 6; // camera kick in pixels during the shutter snap
// ---------------------------------------------------------------------------------------------

const FRAMES = [
  {
    src: '/assets/abstract-02.jpg',
    title: 'Arc Study in Ochre',
    caption: 'Medium-format exposure captured under tungsten studio light. Release the shutter to advance the roll.',
    meta: '1/250s · f/2.8 · ISO 400',
  },
  {
    src: '/assets/abstract-05.jpg',
    title: 'Dune Ridges at Dusk',
    caption: 'Raking evening light across sculpted forms, recorded on fine-grain negative stock.',
    meta: '1/500s · f/4.0 · ISO 200',
  },
  {
    src: '/assets/abstract-07.jpg',
    title: 'Concentric Glass',
    caption: 'Refracted concentric rings photographed through a 90mm macro lens at close focus.',
    meta: '1/125s · f/2.0 · ISO 800',
  },
  {
    src: '/assets/depth-color.jpg',
    title: 'Highland Horizon',
    caption: 'Layered atmospheric haze over distant ridges, exposed for the mid-tone highlights.',
    meta: '1/1000s · f/5.6 · ISO 100',
  },
];

// Preload all frames so swaps are instantaneous.
FRAMES.forEach((item) => {
  const img = new Image();
  img.src = item.src;
});

const photo = document.querySelector('[data-photo]');
const bladeTop = document.querySelector('[data-blade-top]');
const bladeBottom = document.querySelector('[data-blade-bottom]');
const flash = document.querySelector('[data-flash]');
const counter = document.querySelector('[data-counter]');
const titleEl = document.querySelector('[data-title]');
const captionEl = document.querySelector('[data-caption]');
const metaEl = document.querySelector('[data-meta]');
const statusEl = document.querySelector('[data-status]');
const button = document.querySelector('.shutter-btn');

let current = 0;
let busy = false;

function triggerShutter() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % FRAMES.length;
  const item = FRAMES[next];
  const d = SHUTTER_DURATION;

  statusEl.textContent = 'EXPOSING…';

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      busy = false;
      statusEl.textContent = 'READY';
    },
  });

  // First micro-flicker & blade snap
  tl.to(photo, { x: -JITTER_PX, y: JITTER_PX * 0.5, filter: 'brightness(1.7) contrast(1.3)', duration: d * 0.12, ease: 'steps(2)' }, 0)
    .to(bladeTop, { yPercent: 102, duration: d * 0.18, ease: 'power3.in' }, 0.04)
    .to(bladeBottom, { yPercent: -102, duration: d * 0.18, ease: 'power3.in' }, 0.04)
    .to(flash, { opacity: FLASH_PEAK, duration: d * 0.12, ease: 'power2.out' }, d * 0.22)
    .add(() => {
      photo.src = item.src;
      counter.textContent = `FRAME ${String(next + 1).padStart(2, '0')} / 0${FRAMES.length}`;
      titleEl.textContent = item.title;
      captionEl.textContent = item.caption;
      metaEl.textContent = item.meta;
    }, d * 0.34)
    // Secondary shutter bounce visible around ~0.36s
    .to(flash, { opacity: 0.12, duration: d * 0.1, ease: 'none' }, d * 0.36)
    .to(flash, { opacity: FLASH_PEAK * 0.55, duration: d * 0.08, ease: 'none' }, d * 0.46)
    .to(flash, { opacity: 0, duration: d * 0.22, ease: 'power2.out' }, d * 0.54)
    .to(bladeTop, { yPercent: 0, duration: d * 0.3, ease: 'power3.out' }, d * 0.48)
    .to(bladeBottom, { yPercent: 0, duration: d * 0.3, ease: 'power3.out' }, d * 0.48)
    .to(photo, { x: JITTER_PX * 0.5, y: -JITTER_PX * 0.4, filter: 'brightness(1.25) contrast(1.1)', duration: d * 0.14, ease: 'steps(2)' }, d * 0.52)
    .to(photo, { x: 0, y: 0, filter: 'brightness(1) contrast(1)', duration: d * 0.2, ease: 'power2.out' }, d * 0.66);
}

button.addEventListener('click', triggerShutter);
