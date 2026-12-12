/**
 * Zigzag illusion slide. The viewport is cut into three slanted bands. One click slides them
 * out of line carrying their slices of the outgoing page; while the eye holds the zigzag, the
 * slice under each band is exchanged, and the bands snap back aligned on the new page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLIPS = [
  // Neighbouring bands overlap by 0.6% so their anti-aliased edges never show a seam.
  'polygon(0% 0%, 100% 0%, 100% 29.6%, 0% 39.6%)',
  'polygon(0% 39%, 100% 29%, 100% 63.6%, 0% 73.6%)',
  'polygon(0% 73%, 100% 63%, 100% 100%, 0% 100%)',
];
const OFFSETS = [-150, 170, -130]; // px each band slides out of line, by index
const DRIFT = [-26, 28, -22]; // extra px of slow drift while out of line
const SLIDE = 0.5; // seconds to slide out of line
const SWAP_AT = 1.2; // seconds in: the slices are exchanged while out of line
const SNAP_AT = 1.5; // seconds in: the bands snap back into register
const SNAP = 0.45; // seconds of the snap
// ---------------------------------------------------------------------------------------------

const bandsEl = document.querySelector('[data-bands]');
const trigger = document.querySelector('[data-trigger]');
const templates = {
  a: document.querySelector('[data-view-a]'),
  b: document.querySelector('[data-view-b]'),
};

// Each band is the full viewport clipped to a slanted strip, holding both pages as slices.
const bands = CLIPS.map((clip, index) => {
  const band = document.createElement('div');
  band.className = 'band';
  band.style.clipPath = clip;
  for (const key of ['a', 'b']) {
    const slice = templates[key].cloneNode(true);
    slice.removeAttribute('data-view-' + key);
    slice.classList.add(key === 'a' ? 'la' : 'lb');
    band.appendChild(slice);
  }
  bandsEl.appendChild(band);
  return band;
});

let state = 'a';
let running = false;

function pass(toB) {
  running = true;
  const tl = gsap.timeline({
    onComplete: () => {
      running = false;
      state = toB ? 'b' : 'a';
      trigger.textContent = toB ? 'Run it back' : 'Run the pass';
    },
  });
  bands.forEach((band, i) => {
    const mag = OFFSETS[i];
    const drift = mag + (i % 2 === 0 ? -1 : 1) * Math.abs(DRIFT[i]);
    tl.to(band, { x: mag, duration: SLIDE, ease: 'power3.inOut' }, 0.05 + i * 0.1);
    tl.to(band, { x: drift, duration: 0.6, ease: 'none' }, 0.62 + i * 0.1);
  });
  bands.forEach((band) => {
    tl.to(band.querySelector('.la'), { autoAlpha: toB ? 0 : 1, duration: 0.06 }, SWAP_AT);
    tl.to(band.querySelector('.lb'), { autoAlpha: toB ? 1 : 0, duration: 0.06 }, SWAP_AT);
  });
  bands.forEach((band, i) => {
    tl.to(band, { x: 0, duration: SNAP, ease: 'power4.inOut' }, SNAP_AT + i * 0.04);
  });
}

trigger.addEventListener('click', () => {
  if (running) return;
  pass(state === 'a');
});
