/**
 * Diamond iris rotate-out transition.
 * A centered four-point diamond polygon clip-path expands from zero to cover the viewport
 * while rotating 90 degrees around the center to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the diamond iris to expand and rotate
const START_ANGLE = 0; // initial orientation in degrees (0 = vertical/horizontal diamond points)
const ROTATE_DEG = 90; // degrees rotated during expansion
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const trigger = document.querySelector('[data-trigger]');

let open = false;
let busy = false;
const state = { progress: 0 };

function applyPolygon() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w / 2;
  const cy = h / 2;
  // Half-diagonal * sqrt(2) guarantees the rotated diamond clears all four corners.
  const maxR = Math.hypot(cx, cy) * 1.48;
  const r = maxR * state.progress;
  const baseRad = ((START_ANGLE + ROTATE_DEG * state.progress) * Math.PI) / 180;

  const pts = [];
  for (let i = 0; i < 4; i++) {
    const a = baseRad + (i * Math.PI) / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
  }
  viewB.style.clipPath = `polygon(${pts.join(', ')})`;
}

applyPolygon();

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;

  gsap.to(state, {
    progress: open ? 1 : 0,
    duration: DURATION,
    ease: EASE,
    onUpdate: applyPolygon,
    onComplete() {
      trigger.textContent = open ? 'Close Diamond Iris' : 'Open Diamond Iris';
      busy = false;
    },
  });
}

window.addEventListener('resize', applyPolygon);
trigger.addEventListener('click', toggle);
