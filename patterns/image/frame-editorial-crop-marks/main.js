/**
 * Editorial crop marks. When the proof sheet opens, the photograph inks up from grey to
 * full saturation, the printer's crop marks draw outward from each corner, the registration
 * targets draw themselves in, the plate-control swatches fill, and the job notes settle —
 * like a proof coming off the press. A dashed register ring keeps spinning and the density
 * readout keeps drifting, so the sheet never goes fully still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INK_TIME = 2.4; // seconds for the photograph to reach full saturation
const MARK_STAGGER = 0.07; // seconds between crop marks drawing
const MARK_TIME = 0.5; // seconds for one crop mark to draw
const SWATCH_STAGGER = 0.05; // seconds between plate-control swatches filling
const DENSITY_FROM = 1.72; // density the readout drifts around
const DENSITY_TO = 1.79;
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const marksH = gsap.utils.toArray('.mark.h');
const marksV = gsap.utils.toArray('.mark.v');
const cores = gsap.utils.toArray('.reg .core');
const crosses = gsap.utils.toArray('.reg .cross');
const swatches = gsap.utils.toArray('[data-swatches] i');
const captionRows = gsap.utils.toArray('.plate-line, .control, .notes');
const densityEl = document.querySelector('[data-density]');

gsap.set(cores, { strokeDasharray: 66, strokeDashoffset: 66 });
gsap.set(crosses, { strokeDasharray: 40, strokeDashoffset: 40 });

const tl = gsap.timeline({ delay: 0.15 });

// The photograph arrives un-inked and saturates up to press colour.
tl.fromTo(
  plate,
  { filter: 'saturate(0.05) contrast(0.92) brightness(1.07)' },
  { filter: 'saturate(1) contrast(1) brightness(1)', duration: INK_TIME, ease: 'power1.inOut' },
  0.15
);

// Crop marks draw outward from each corner of the trim: horizontals along X, verticals along Y.
tl.from(marksH, { scaleX: 0, duration: MARK_TIME, ease: 'power3.out', stagger: MARK_STAGGER }, 0.45);
tl.from(marksV, { scaleY: 0, duration: MARK_TIME, ease: 'power3.out', stagger: MARK_STAGGER }, 0.52);

// Registration targets draw in: circle first, then the cross.
tl.to(cores, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out', stagger: 0.12 }, 1.45);
tl.to(crosses, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.out', stagger: 0.06 }, 1.65);

// Plate-control swatches fill, then the job notes settle in.
tl.from(swatches, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.45, ease: 'power2.out', stagger: SWATCH_STAGGER }, 2.15);
tl.from(captionRows, { autoAlpha: 0, y: 10, duration: 0.6, ease: 'power2.out', stagger: 0.14 }, 2.45);

// The density readout keeps drifting while the press runs.
const density = { v: DENSITY_FROM };
gsap.to(density, {
  v: DENSITY_TO,
  duration: 1.7,
  repeat: -1,
  yoyo: true,
  ease: 'sine.inOut',
  onUpdate() {
    densityEl.textContent = density.v.toFixed(2);
  },
});
