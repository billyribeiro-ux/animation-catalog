/**
 * Pill select. A segmented control with one highlight pill: choosing an option sends the pill
 * gliding to it, stretching to the label's width as it travels, while the label colours swap.
 * The viewfinder re-frames to the aspect ratio of the chosen mode.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.8; // seconds for the pill to reach the chosen option
const SLIDE_EASE = 'expo.out'; // it leaves at once and lands softly
const FADE = 0.45; // seconds for the label colours and the mode copy
const FRAME = 0.9; // seconds for the viewfinder to re-frame
const FRAME_EASE = 'expo.inOut';
const INSET = 48; // px kept clear around the frame inside the stage
const REST = '#8f929a'; // label colour of an unselected option
const ACTIVE = '#0d0e11'; // label colour on the pill
const MODES = {
  photo: { ratio: 4 / 3, hud: 'Photo · 24 MP', title: 'Photo', copy: 'Full-resolution stills with ProRAW, smart HDR bracketing and a 24 mm equivalent lens.', specs: ['24 MP', '—', 'RAW'] },
  video: { ratio: 16 / 9, hud: 'Video · 4K 60', title: 'Video', copy: 'Cinematic 4K at 60 fps with sensor-shift stabilisation and 10-bit HDR recording.', specs: ['4K', '60 fps', 'ProRes'] },
  portrait: { ratio: 1, hud: 'Portrait · ƒ1.8', title: 'Portrait', copy: 'Natural depth from the dual camera, with focus and bokeh you can set after the shot.', specs: ['12 MP', '—', 'HEIF'] },
  pano: { ratio: 21 / 9, hud: 'Pano · Sweep', title: 'Pano', copy: 'Sweep the horizon for a 63 megapixel panorama, stitched as you move.', specs: ['63 MP', '—', 'DNG'] },
};
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const seg = document.querySelector('[data-seg]');
const pill = seg.querySelector('[data-pill]');
const options = gsap.utils.toArray('[data-mode]');
const stage = document.querySelector('[data-stage]');
const frame = document.querySelector('[data-frame]');
const copy = {
  hud: document.querySelector('[data-hud]'),
  title: document.querySelector('[data-title]'),
  text: document.querySelector('[data-copy]'),
  specs: gsap.utils.toArray('.specs dd'),
};

let mode = null;

// Where the pill must sit to cover `option`: its box, measured from the control's edge.
function slot(option) {
  const box = option.getBoundingClientRect();
  const origin = seg.getBoundingClientRect();
  return { x: box.left - origin.left - 4, width: box.width };
}

// The largest frame of `ratio` that fits inside the stage.
function fit(ratio) {
  const box = stage.getBoundingClientRect();
  const width = box.width - INSET * 2;
  const height = box.height - INSET * 2;
  return width / ratio > height ? { width: height * ratio, height } : { width, height: width / ratio };
}

function setMode(name, animate) {
  const data = MODES[name];
  mode = name;
  const chosen = options.find((option) => option.dataset.mode === name);
  options.forEach((option) => option.setAttribute('aria-checked', String(option === chosen)));
  frame.classList.toggle('is-video', name === 'video');

  copy.hud.textContent = data.hud;
  copy.title.textContent = data.title;
  copy.text.textContent = data.copy;
  copy.specs.forEach((dd, index) => (dd.textContent = data.specs[index]));

  // A relayout (fonts ready, resize) jumps straight to the resting state.
  const time = animate && !reduced ? 1 : 0;
  const colours = options.map((option) => (option === chosen ? ACTIVE : REST));
  gsap.to(pill, { ...slot(chosen), duration: SLIDE * time, ease: SLIDE_EASE, overwrite: 'auto' });
  gsap.to(frame, { ...fit(data.ratio), duration: FRAME * time, ease: FRAME_EASE, overwrite: 'auto' });
  gsap.to(options, { color: (index) => colours[index], duration: FADE * time, ease: 'power2.out' });
  gsap.fromTo(
    [copy.hud, copy.title, copy.text, ...copy.specs],
    { opacity: 0, y: 8 },
    { opacity: 1, y: 0, duration: FADE * time, stagger: 0.04 * time, ease: 'power3.out', overwrite: 'auto' },
  );
}

options.forEach((option) =>
  option.addEventListener('click', () => {
    if (option.dataset.mode !== mode) setMode(option.dataset.mode, true);
  }),
);

// Arrow keys step through the group, as they do in a native radio group.
seg.addEventListener('keydown', (event) => {
  const index = options.indexOf(event.target.closest('[data-mode]'));
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (index < 0 || !step) return;
  event.preventDefault();
  const next = options[(index + step + options.length) % options.length];
  next.focus();
  setMode(next.dataset.mode, true);
});

const relayout = () => setMode(mode ?? 'photo', false);
document.fonts.ready.then(relayout);
window.addEventListener('resize', relayout);
relayout();
