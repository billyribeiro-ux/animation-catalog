/**
 * Multi-layer horizon parallax. A fixed stage holds a sky, a sun, three ridge
 * silhouettes and a band of mist; each layer rises by its own distance as the
 * page scrolls, so a flat dusk illustration opens into readable depth.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll range of the page, in viewport heights
// How far each layer rises by the end of the track, in viewport heights.
const RISES = [
  ['sky', 8],
  ['sun', 18],
  ['far', 14],
  ['mist', 18],
  ['mid', 2],
  ['near', 6],
  ['fore', 10],
];
const BASE_ALTITUDE = 2160; // metres shown at scroll 0
const ALTITUDE_GAIN = 640; // metres gained across the track
// ---------------------------------------------------------------------------------------------

const layers = RISES.map(([name, rise]) => ({
  el: document.querySelector(`[data-layer="${name}"]`),
  rise,
}));
const alt = document.querySelector('[data-alt]');
let lastAlt = -1;

function frame() {
  const vh = window.innerHeight;
  const max = document.documentElement.scrollHeight - vh;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

  for (const { el, rise } of layers) {
    el.style.transform = `translate3d(0, ${(-rise * p * vh / 100).toFixed(1)}px, 0)`;
  }

  const metres = Math.round((BASE_ALTITUDE + p * ALTITUDE_GAIN) / 10) * 10;
  if (metres !== lastAlt) {
    lastAlt = metres;
    alt.textContent = `${Math.floor(metres / 1000)} ${String(metres % 1000).padStart(3, '0')} m`;
  }
}

window.addEventListener('resize', frame);
function loop() {
  frame();
  requestAnimationFrame(loop);
}
loop();
