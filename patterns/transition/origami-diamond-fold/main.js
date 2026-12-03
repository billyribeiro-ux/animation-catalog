/**
 * Origami diamond fold transition.
 *
 * Four triangular flaps sit inside a 45-degree rotated container so their hinges run along the
 * four outer corners of the viewport. They fold inward in 3D to meet at center, swap the scene
 * underneath, and unfold outward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD_DURATION = 1.25; // seconds for flaps to fold inward to center
const UNFOLD_DURATION = 1.3; // seconds for flaps to unfold outward
const FLAP_STAGGER = 0.09; // stagger between the four corner flaps
const OPEN_ANGLE = 102; // degrees each flap opens outward when hidden
const PERSPECTIVE = 1500; // 3D perspective depth in px
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const wrap = document.querySelector('[data-origami]');
const crease = document.querySelector('[data-crease]');
const mark = document.querySelector('[data-mark]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const folioEl = document.querySelector('[data-folio]');

const flaps = [
  { el: document.querySelector('[data-flap="tl"]'), axis: 'rotationY', open: OPEN_ANGLE },
  { el: document.querySelector('[data-flap="tr"]'), axis: 'rotationX', open: OPEN_ANGLE },
  { el: document.querySelector('[data-flap="br"]'), axis: 'rotationY', open: -OPEN_ANGLE },
  { el: document.querySelector('[data-flap="bl"]'), axis: 'rotationX', open: -OPEN_ANGLE },
];

let active = 0;
let busy = false;

function resetOpen() {
  flaps.forEach(({ el, axis, open }) => {
    gsap.set(el, { transformPerspective: PERSPECTIVE, [axis]: open });
  });
  gsap.set(crease, { opacity: 0 });
  gsap.set(mark, { opacity: 0, scale: 0.82 });
}

resetOpen();

function toggleFolio() {
  if (busy) return;
  busy = true;
  const next = 1 - active;

  mark.textContent = next === 1 ? 'Folio II' : 'Folio I';
  resetOpen();
  gsap.set(wrap, { autoAlpha: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(wrap, { autoAlpha: 0 });
      busy = false;
    },
  });

  // Phase 1: fold four corner flaps inward to meet at the viewport center.
  flaps.forEach(({ el, axis }, i) => {
    tl.to(
      el,
      { [axis]: 0, duration: FOLD_DURATION, ease: 'power2.inOut' },
      i * FLAP_STAGGER
    );
  });

  const closedAt = FOLD_DURATION + FLAP_STAGGER * 2.5;
  tl.to(crease, { opacity: 1, duration: 0.28, ease: 'power2.out' }, closedAt - 0.25)
    .to(mark, { opacity: 1, scale: 1, duration: 0.26, ease: 'power2.out' }, closedAt - 0.18);

  // Swap the underlying view at the closed diamond seam.
  tl.call(() => {
    scenes[active].classList.remove('is-active');
    scenes[next].classList.add('is-active');
    active = next;
    document.body.classList.toggle('is-dark', next === 1);
    folioEl.textContent = next === 1 ? 'Folio 02 / 02' : 'Folio 01 / 02';
    labelEl.textContent = next === 1 ? 'Fold to Folio I' : 'Fold to Folio II';
  }, null, closedAt + 0.04);

  // Phase 2: unfold outward to unveil the incoming scene.
  const unfoldAt = closedAt + 0.1;
  tl.to(crease, { opacity: 0, duration: 0.24 }, unfoldAt)
    .to(mark, { opacity: 0, scale: 1.08, duration: 0.24 }, unfoldAt);

  flaps.forEach(({ el, axis, open }, i) => {
    tl.to(
      el,
      { [axis]: open, duration: UNFOLD_DURATION, ease: 'power2.inOut' },
      unfoldAt + (3 - i) * FLAP_STAGGER
    );
  });
}

trigger.addEventListener('click', toggleFolio);
