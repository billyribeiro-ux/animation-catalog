/**
 * X-ray lightbox negative view. The photograph sits on a flickering lightbox as a glowing
 * radiographic negative — inverted, desaturated, pushed toward cyan, under a lamp that
 * stutters and scanlines that never quite sit still. Clicking the film runs a two-second
 * restore: the inversion, tint and lamp brightness cross back to the positive, the flicker
 * dies and the clamp LEDs turn from cyan to amber. Clicking again re-reverses the timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RESTORE = 2.0; // seconds for the negative-to-positive restore
const NEG = { inv: 1, gray: 0.55, bri: 1.16, con: 1.1, hue: -30 }; // the radiograph grade
const POS = { inv: 0, gray: 0.04, bri: 1.02, con: 1.05, hue: 0 }; // the archive grade
const LAMP_NEG = 0.95; // lamp opacity while the negative is up
const LAMP_POS = 0.42; // lamp opacity once the positive is clamped
// ---------------------------------------------------------------------------------------------

const room = document.querySelector('[data-room]');
const film = document.querySelector('[data-film]');
const plate = document.querySelector('[data-plate]');
const lamp = document.querySelector('[data-lamp]');
const view = document.querySelector('[data-view]');

const state = { ...NEG };

function applyFilm() {
  plate.style.filter = `invert(${state.inv.toFixed(3)}) grayscale(${state.gray.toFixed(3)}) brightness(${state.bri.toFixed(3)}) contrast(${state.con.toFixed(3)}) hue-rotate(${state.hue.toFixed(1)}deg)`;
}

const restore = gsap.timeline({
  paused: true,
  defaults: { duration: RESTORE, ease: 'power1.inOut' },
});
restore.to(state, { ...POS, onUpdate: applyFilm }, 0);
restore.to(lamp, { opacity: LAMP_POS }, 0);

let negative = true;

film.addEventListener('click', () => {
  negative = !negative;
  room.classList.toggle('pos', !negative);
  room.classList.toggle('glow', negative);
  view.textContent = negative ? 'Neg · radiograph' : 'Pos · archive';
  if (negative) restore.reverse();
  else restore.play();
});

applyFilm();
lamp.style.opacity = LAMP_NEG;
