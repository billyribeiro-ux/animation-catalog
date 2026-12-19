/**
 * Toy theatre cutout slots. Seven painted paper layers — backcloth, hills, tower, two
 * pine rows, two figures and a title placard — slide in from alternate wings along wooden
 * slot bars until the bare stage assembles into the full-depth scene. A status rail counts
 * the layers seated, read straight off each layer's actual transform.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const A_OUT = 1.15; // seconds when the bare-stage copy leaves: it stays through the slide, so the middle still keeps its copy
const SET_START = 0.35; // seconds when the first layer slides
const SET_STEP = 0.1; // seconds between layers
const SLOT_RUN = 0.5; // seconds one layer takes to cross its slot
const B_IN = 1.45; // seconds when the assembled-page copy arrives
const EXIT_STEP = 0.07; // seconds between layers leaving on the strike
// ---------------------------------------------------------------------------------------------

// Alternating wings, depth order. Offsets are sized per layer so each starts just outside
// the proscenium opening and stays visibly displaced inside it through the middle of its run.
const FROMS = [-105, 105, 30, -45, 60, -70, -75];
const layers = [...document.querySelectorAll('[data-l]')].map((el, i) => ({
  el,
  from: FROMS[i] ?? -116,
}));
const seatedEl = document.querySelector('[data-seated]');
const fillEl = document.querySelector('[data-rfill]');
let lastCount = -1;

gsap.set('[data-blockb]', { autoAlpha: 0, y: 14 });
layers.forEach((l) => gsap.set(l.el, { xPercent: l.from, autoAlpha: 0 })); // hidden until its slot turns

function updateRail() {
  const seated = layers.filter((l) => gsap.getProperty(l.el, 'xPercent') === 0).length;
  if (seated !== lastCount) {
    lastCount = seated;
    seatedEl.textContent = String(seated);
  }
  gsap.set(fillEl, { scaleX: seated / layers.length });
}

const fwd = gsap.timeline({ paused: true, onUpdate: updateRail });
fwd.to('[data-blocka]', { autoAlpha: 0, y: -12, duration: 0.28, ease: 'power2.in' }, A_OUT);
fwd.fromTo(
  '[data-blockb]',
  { autoAlpha: 0, y: 14 },
  { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' },
  B_IN,
);
layers.forEach((l, i) => {
  fwd.set(l.el, { autoAlpha: 1 }, SET_START + i * SET_STEP);
  fwd.fromTo(
    l.el,
    { xPercent: l.from },
    { xPercent: 0, duration: SLOT_RUN, ease: 'power2.inOut' },
    SET_START + i * SET_STEP,
  );
});

const rev = gsap.timeline({ paused: true, onUpdate: updateRail });
rev.to('[data-blockb]', { autoAlpha: 0, y: 10, duration: 0.25, ease: 'power1.in' }, 0);
[...layers].reverse().forEach((l, i) => {
  rev.to(l.el, { xPercent: l.from, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0.15 + i * EXIT_STEP);
});
rev.to('[data-blocka]', { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 1.05);

let mode = 'bare';
fwd.eventCallback('onComplete', () => { mode = 'set'; });
rev.eventCallback('onComplete', () => { mode = 'bare'; });

document.querySelector('[data-raise]').addEventListener('click', () => {
  if (mode !== 'bare') return;
  mode = 'moving';
  fwd.restart();
});
document.querySelector('[data-strike]').addEventListener('click', () => {
  if (mode !== 'set') return;
  mode = 'moving';
  rev.restart();
});

updateRail();
