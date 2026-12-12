/**
 * Tip-in plate, gutter paste.
 *
 * An open book spread. One click runs a paste brush down the gutter laying a wet bead, pulls
 * the worn leaf free while the incoming plate is laid into the spread, and presses it flat
 * under a bone folder; the wet sheen wipes away as the folder passes and the plate is bonded.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_AT = 0.15; // second the brush starts its run down the gutter
const LEAF_OUT = 0.85; // second the old leaf is pulled free
const PLATE_AT = 0.9; // second the plate starts laying into the window
const FOLDER_AT = 1.5; // second the bone folder strokes out from the gutter
const DONE_AT = 1.9; // second everything of the pass is gone
// ---------------------------------------------------------------------------------------------

const state = document.querySelector('[data-state]');
const brush = document.querySelector('[data-brush]');
const bead = document.querySelector('[data-bead]');
const leaf = document.querySelector('[data-leaf]');
const plate = document.querySelector('[data-plate]');
const shadow = document.querySelector('[data-shadow]');
const gloss = document.querySelector('[data-gloss]');
const folder = document.querySelector('[data-folder]');

const tl = gsap.timeline({ paused: true });

// The trigger stands down as soon as the pass begins.
tl.to('.trigger', { autoAlpha: 0, duration: 0.15, ease: 'none' }, 0);

// Paste brush runs a wet bead down the gutter.
tl.fromTo(brush, { y: 0, autoAlpha: 1 }, { y: 300, duration: 0.7, ease: 'none', immediateRender: false }, BRUSH_AT);
tl.fromTo(bead, { scaleY: 0 }, { scaleY: 1, duration: 0.7, ease: 'none', immediateRender: false }, BRUSH_AT);
tl.to(brush, { autoAlpha: 0, duration: 0.15, ease: 'none' }, 0.8);

// The old leaf is pulled free while the plate arrives over it.
tl.to(leaf, { autoAlpha: 0, y: -16, rotation: -3.8, duration: 0.32, ease: 'power1.in' }, LEAF_OUT);
tl.fromTo(
  plate,
  { yPercent: -95, rotation: -4, autoAlpha: 0 },
  { autoAlpha: 1, duration: 0.16, ease: 'none', immediateRender: false },
  PLATE_AT
);
tl.to(plate, { yPercent: 0, rotation: 0, duration: 0.45, ease: 'power3.out' }, 1.06);
tl.fromTo(
  shadow,
  { autoAlpha: 0.5, scaleX: 1.18, scaleY: 0.55, y: 30 },
  { autoAlpha: 0.28, scaleX: 1, scaleY: 1, y: 0, duration: 0.45, ease: 'power3.out', immediateRender: false },
  1.06
);

// Wet paste sheen rises, then is pressed flat and wiped away by the bone folder.
tl.fromTo(gloss, { autoAlpha: 0 }, { autoAlpha: 0.42, duration: 0.18, ease: 'none', immediateRender: false }, 1.1);
tl.add(() => {
  state.textContent = 'Folio 14 · paste wet';
}, 1.2);
tl.fromTo(
  folder,
  { x: 0, autoAlpha: 1 },
  { x: 400, duration: 0.35, ease: 'power1.inOut', immediateRender: false },
  FOLDER_AT
);
tl.to(gloss, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 1.55);
tl.add(() => {
  state.textContent = 'Folio 14 · plate tipped in';
}, 1.55);
tl.to(folder, { autoAlpha: 0, duration: 0.1, ease: 'none' }, 1.8);

// The way back appears once the spread is finished.
tl.fromTo('.replay', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'none', immediateRender: false }, 1.8);
tl.set({}, {}, DONE_AT);

document.querySelector('.trigger').addEventListener('click', () => tl.play(0));

document.querySelector('.replay').addEventListener('click', () => {
  tl.pause(0);
  state.textContent = 'Folio 14 · leaf loose';
  gsap.set('.trigger', { autoAlpha: 1 });
  gsap.set('.replay', { autoAlpha: 0 });
  gsap.set(leaf, { autoAlpha: 1, y: 0, rotation: -1.4 });
  gsap.set(plate, { autoAlpha: 0, yPercent: -95, rotation: -4 });
  gsap.set(shadow, { autoAlpha: 0, scaleX: 1.18, scaleY: 0.55, y: 30 });
  gsap.set(gloss, { autoAlpha: 0 });
  gsap.set(folder, { autoAlpha: 0, x: 0 });
  gsap.set(brush, { autoAlpha: 0, y: 0 });
  gsap.set(bead, { scaleY: 0 });
});
