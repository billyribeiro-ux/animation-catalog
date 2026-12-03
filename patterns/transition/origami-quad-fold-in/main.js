/**
 * Origami quad fold-in: four viewport quadrants hinge on inner center edges in 4-fold pinwheel
 * symmetry, folding inward in 3D perspective, swapping each flap face at 90 degrees, and
 * unfolding outward to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_IN_DURATION = 0.78; // seconds for each quadrant flap to fold inward to center
const FOLD_OUT_DURATION = 0.84; // seconds for each quadrant flap to unfold flat again
const QUAD_STAGGER = 0.08; // seconds staggering the four quadrants around the pinwheel
const FOLD_ANGLE = 94; // degrees each flap folds inward toward the central crease
const EASE_IN = 'power2.in';
const EASE_OUT = 'power2.out';
// ---------------------------------------------------------------------------------------------

const folios = [...document.querySelectorAll('[data-folio]')];
const stage = document.querySelector('[data-stage]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Fold · Study II', 'Fold · Study I'];

// Pinwheel quadrant definitions: [col, row, transformOrigin, axis, foldSign]
const QUADS = [
  { col: 0, row: 0, origin: '100% 50%', axis: 'rotateY', sign: 1 },
  { col: 1, row: 0, origin: '50% 100%', axis: 'rotateX', sign: -1 },
  { col: 1, row: 1, origin: '0% 50%', axis: 'rotateY', sign: -1 },
  { col: 0, row: 1, origin: '50% 0%', axis: 'rotateX', sign: 1 },
];

let current = 0;
let busy = false;

function buildSlice(sourceView, col, row) {
  const slice = document.createElement('div');
  slice.className = 'flap-slice';
  slice.style.left = `${-col * 100}%`;
  slice.style.top = `${-row * 100}%`;
  const clone = sourceView.cloneNode(true);
  clone.classList.add('is-active');
  clone.removeAttribute('data-folio');
  slice.appendChild(clone);
  return slice;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = folios[current];
  const incoming = folios[next];
  stage.innerHTML = '';

  const flaps = QUADS.map((quad) => {
    const flap = document.createElement('div');
    flap.className = 'flap';
    flap.style.gridColumn = String(quad.col + 1);
    flap.style.gridRow = String(quad.row + 1);
    flap.style.transformOrigin = quad.origin;

    const outSlice = buildSlice(outgoing, quad.col, quad.row);
    const inSlice = buildSlice(incoming, quad.col, quad.row);
    inSlice.style.display = 'none';

    const shade = document.createElement('div');
    shade.className = 'flap-shade';

    flap.appendChild(outSlice);
    flap.appendChild(inSlice);
    flap.appendChild(shade);
    stage.appendChild(flap);

    return { flap, outSlice, inSlice, shade, quad };
  });

  gsap.set(stage, { visibility: 'visible' });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(stage, { visibility: 'hidden' });
      stage.innerHTML = '';
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-crimson', current === 1);
      busy = false;
    },
  });

  flaps.forEach(({ flap, outSlice, inSlice, shade, quad }, index) => {
    const start = index * QUAD_STAGGER;
    const mid = start + FOLD_IN_DURATION;
    const foldVars = { [quad.axis]: quad.sign * FOLD_ANGLE, duration: FOLD_IN_DURATION, ease: EASE_IN };
    const unfoldVars = { [quad.axis]: 0, duration: FOLD_OUT_DURATION, ease: EASE_OUT };

    tl.to(flap, foldVars, start)
      .to(shade, { opacity: 0.78, duration: FOLD_IN_DURATION, ease: EASE_IN }, start)
      .call(
        () => {
          outSlice.style.display = 'none';
          inSlice.style.display = 'block';
        },
        [],
        mid
      )
      .to(flap, unfoldVars, mid)
      .to(shade, { opacity: 0, duration: FOLD_OUT_DURATION, ease: EASE_OUT }, mid);
  });
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
