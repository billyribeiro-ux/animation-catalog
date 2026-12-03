/**
 * Venetian diagonal blades transition.
 *
 * Slices the outgoing view into ten -24deg diagonal strips using a counter-rotated inner scene
 * layer, then pivots each strip open in 3D sequence to reveal the incoming view underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 10; // number of diagonal Venetian slats
const BLADE_DURATION = 1.05; // seconds for a single blade to rotate open
const STAGGER = 0.11; // seconds between consecutive blades
const PERSPECTIVE = 1150; // 3D rotation perspective in px
const OPEN_ANGLE = 94; // degrees each blade rotates to vanish edge-on
// ---------------------------------------------------------------------------------------------

const underlay = document.querySelector('[data-underlay]');
const bladesWrap = document.querySelector('[data-blades-wrap]');
const bladesStage = document.querySelector('[data-blades-stage]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const indexEl = document.querySelector('[data-index]');

const templates = [
  { el: document.querySelector('#scene-forest'), btn: 'Rotate Blades Open', idx: 'Pavilion 01 / 02' },
  { el: document.querySelector('#scene-ivory'), btn: 'Return to Timber Shade', idx: 'Pavilion 02 / 02' },
];

let active = 0;
let busy = false;

function cloneScene(i) {
  return templates[i].el.content.firstElementChild.cloneNode(true);
}

// Create ten diagonal slats; each inner container counter-offsets its slice index and counter-rotates.
const blades = Array.from({ length: BLADE_COUNT }, (_, i) => {
  const blade = document.createElement('div');
  blade.className = 'blade';

  const inner = document.createElement('div');
  inner.className = 'blade-inner';
  inner.style.left = `${-i * 100}%`;

  const sceneSlot = document.createElement('div');
  sceneSlot.className = 'blade-scene';

  const shade = document.createElement('div');
  shade.className = 'blade-shade';

  inner.appendChild(sceneSlot);
  blade.append(inner, shade);
  bladesStage.appendChild(blade);
  return { blade, sceneSlot, shade };
});

function setUnderlay(i) {
  underlay.replaceChildren(cloneScene(i));
  document.body.classList.toggle('is-ivory', i === 1);
  labelEl.textContent = templates[i].btn;
  indexEl.textContent = templates[i].idx;
}

setUnderlay(0);

function openBlades() {
  if (busy) return;
  busy = true;
  const from = active;
  const to = 1 - active;

  // Populate the ten diagonal slats with the outgoing scene, then mount the incoming scene underneath.
  blades.forEach(({ blade, sceneSlot, shade }) => {
    sceneSlot.replaceChildren(cloneScene(from));
    gsap.set(blade, { transformPerspective: PERSPECTIVE, rotationY: 0, autoAlpha: 1 });
    gsap.set(shade, { opacity: 0 });
  });

  gsap.set(bladesWrap, { autoAlpha: 1 });
  setUnderlay(to);

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      gsap.set(bladesWrap, { autoAlpha: 0 });
      busy = false;
    },
  });

  blades.forEach(({ blade, shade }, i) => {
    const start = i * STAGGER;
    tl.to(
      blade,
      { rotationY: OPEN_ANGLE, duration: BLADE_DURATION, ease: 'power3.inOut' },
      start
    )
      .to(shade, { opacity: 0.95, duration: BLADE_DURATION * 0.72, ease: 'power2.in' }, start)
      .to(blade, { autoAlpha: 0, duration: 0.12 }, start + BLADE_DURATION - 0.1);
  });
}

trigger.addEventListener('click', openBlades);
