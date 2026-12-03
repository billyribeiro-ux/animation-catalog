/**
 * Layered depth card. The card is a stack of planes — photograph, shade, index numeral,
 * title block, status chip and a moving glare. Every plane chases the pointer with its own
 * parallax factor and its own chase lag (shallow planes snap to it, floating planes drift
 * in later), while the card itself tilts in 3D around the pointer's offset from centre.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_MAX = 6.5; // degrees of card tilt at the edge of the stage
const FACTORS = { photo: 9, shade: 6, index: -26, title: 34, chip: 48, glare: 14 }; // px each plane travels
const DEPTH = { photo: 0, shade: 0, index: 46, title: 64, chip: 88, glare: 30 }; // translateZ per plane
const CHASE = { photo: 0.17, shade: 0.15, index: 0.1, title: 0.11, chip: 0.075, glare: 0.2, tilt: 0.1 };
const GLARE_ALPHA = 0.34; // peak glare opacity while the pointer is on the stage
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');

const planes = Object.keys(FACTORS).map((name) => ({
  el: card.querySelector(`[data-plane="${name}"]`),
  factor: FACTORS[name],
  z: DEPTH[name],
  ease: CHASE[name],
  x: 0,
  y: 0,
}));
const glare = planes.find((plane) => plane.el.dataset.plane === 'glare');

let rect = null;
const pointer = { nx: 0, ny: 0, inside: false };
const tilt = { rx: 0, ry: 0 };
let glareNow = 0;

function measure() {
  rect = stage.getBoundingClientRect();
}

stage.addEventListener('pointerenter', measure);

stage.addEventListener('pointermove', (event) => {
  if (!rect) measure();
  const halfW = Math.max(rect.width / 2, 1);
  const halfH = Math.max(rect.height / 2, 1);
  pointer.nx = Math.max(-1.15, Math.min(1.15, (event.clientX - (rect.left + halfW)) / halfW));
  pointer.ny = Math.max(-1.15, Math.min(1.15, (event.clientY - (rect.top + halfH)) / halfH));
  pointer.inside = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.nx = 0;
  pointer.ny = 0;
  pointer.inside = false;
});

function frame() {
  const txTilt = pointer.nx * TILT_MAX;
  const tyTilt = -pointer.ny * TILT_MAX;
  tilt.ry += (txTilt - tilt.ry) * CHASE.tilt;
  tilt.rx += (tyTilt - tilt.rx) * CHASE.tilt;
  card.style.transform = `rotateX(${tilt.rx.toFixed(3)}deg) rotateY(${tilt.ry.toFixed(3)}deg)`;

  for (const plane of planes) {
    const targetX = pointer.nx * plane.factor;
    const targetY = pointer.ny * plane.factor;
    plane.x += (targetX - plane.x) * plane.ease;
    plane.y += (targetY - plane.y) * plane.ease;
    plane.el.style.transform = `translate3d(${plane.x.toFixed(2)}px, ${plane.y.toFixed(2)}px, ${plane.z}px)`;
  }

  const glareTarget = pointer.inside ? GLARE_ALPHA : 0;
  glareNow += (glareTarget - glareNow) * 0.08;
  glare.el.style.opacity = glareNow.toFixed(3);

  requestAnimationFrame(frame);
}

measure();
if (reduced) {
  // Static composition: park the planes at their rest offsets once.
  for (const plane of planes) {
    plane.el.style.transform = `translate3d(0px, 0px, ${plane.z}px)`;
  }
} else {
  requestAnimationFrame(frame);
}

window.addEventListener('resize', measure);
