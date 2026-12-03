/**
 * Loupe cursor with context switching.
 *
 * Wherever the pointer crosses a [data-lens] element the cursor becomes a framed loupe
 * showing the image underneath at ZOOM times its rendered size; over everything else it
 * collapses into a small plain dot. One rAF loop smooths both the position and the size so
 * the switch reads as a single morph rather than a swap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOUPE_SIZE = 208; // diameter of the magnifying loupe, px
const DOT_SIZE = 18; // diameter of the plain dot cursor elsewhere
const ZOOM = 2.6; // magnification inside the loupe
const FOLLOW = 15; // smoothing rate; higher hugs the pointer tighter
// ---------------------------------------------------------------------------------------------

const loupe = document.querySelector('[data-loupe]');
const modeChip = document.querySelector('[data-mode]');

let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let cx = px;
let cy = py;
let size = DOT_SIZE;
let lens = null; // the plate under the pointer, if any

document.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  lens = event.target.closest('[data-lens]');
  loupe.style.opacity = '1';
  loupe.classList.toggle('dot', !lens);
  modeChip.classList.toggle('is-loupe', Boolean(lens));
  modeChip.textContent = lens ? `Loupe · ${ZOOM.toFixed(1)}× Zoom` : 'Plain Dot · Reading';
  if (!lens) {
    loupe.style.backgroundImage = 'none';
  }
});

let last = performance.now();

function frame(now) {
  const k = 1 - Math.exp(-FOLLOW * Math.min(0.1, (now - last) / 1000));
  last = now;
  cx += (px - cx) * k;
  cy += (py - cy) * k;
  size += ((lens ? LOUPE_SIZE : DOT_SIZE) - size) * k;

  loupe.style.width = `${size}px`;
  loupe.style.height = `${size}px`;
  loupe.style.transform = `translate3d(${cx - size / 2}px, ${cy - size / 2}px, 0)`;

  if (lens) {
    const img = lens.querySelector('img');
    const rect = img.getBoundingClientRect();
    loupe.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
    loupe.style.backgroundSize = `${rect.width * ZOOM}px ${rect.height * ZOOM}px`;
    loupe.style.backgroundPosition = `${size / 2 - (cx - rect.left) * ZOOM}px ${size / 2 - (cy - rect.top) * ZOOM}px`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
