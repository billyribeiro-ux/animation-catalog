/**
 * Magnifier cursor lens. Two copies of the same composition: the base is demagnified and
 * muted; the lens is a circular clip holding a full-size copy whose transform is solved so
 * the content point under the pointer always sits at the centre of the glass. The lens
 * follows on an exponential lag, so it keeps travelling briefly after the pointer stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEMAG = 0.6; // scale of the surrounding, demagnified copy
const LENS_R = 140; // radius of the loupe, px
const TAIL = 0.12; // seconds of the exponential follow lag
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const base = document.querySelector('[data-base]');
const lens = document.querySelector('[data-lens]');
const lensInner = document.querySelector('[data-lens-inner]');

lensInner.appendChild(base.querySelector('.content').cloneNode(true));
document.documentElement.style.setProperty('--demag', DEMAG);
document.documentElement.style.setProperty('--lens-r', `${LENS_R}px`);

const MAG = 1 / DEMAG;
let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let cx = px;
let cy = py;

stage.addEventListener('pointermove', (e) => {
  px = e.clientX;
  py = e.clientY;
});

function place() {
  lens.style.transform = `translate(${(cx - LENS_R).toFixed(1)}px, ${(cy - LENS_R).toFixed(1)}px)`;
  // Content point currently under the pointer (the base copy scales around the centre).
  const contentX = window.innerWidth / 2 + (cx - window.innerWidth / 2) / DEMAG;
  const contentY = window.innerHeight / 2 + (cy - window.innerHeight / 2) / DEMAG;
  lensInner.style.transform = `translate(${(cx - MAG * contentX).toFixed(1)}px, ${(cy - MAG * contentY).toFixed(1)}px) scale(${MAG})`;
}

place();

gsap.ticker.add((time, deltaMs) => {
  const dt = Math.min(0.05, Math.max(0.001, deltaMs / 1000));
  const k = 1 - Math.exp(-dt / TAIL);
  cx += (px - cx) * k;
  cy += (py - cy) * k;
  place();
});

window.addEventListener('resize', place);
