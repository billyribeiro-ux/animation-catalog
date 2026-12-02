/**
 * Split-flap picture. The board is a grid of hinged cells. Each cell holds the next picture's
 * top half underneath, the current picture's bottom half below, and a flap that falls forward
 * from the hinge: its front shows the current top, its reverse the next bottom. Hovering the
 * board turns every flap in a loose left-to-right wave and cycles to the next picture.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12; // flaps across the board
const ROWS = 8; // flaps down the board
const IMAGES = ['/assets/abstract-05.jpg', '/assets/abstract-01.jpg', '/assets/abstract-07.jpg'];
const WAVE = 0.028; // seconds between one column and the next
const JITTER = 0.26; // seconds of scattered extra delay per flap
const FALL = 0.55; // seconds a single flap takes to fall
const TURN = -179.5; // degrees the flap falls to; a hair short keeps it in front of the half below
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const rows = gsap.utils.toArray('[data-row]');
const jitter = (at) => {
  const value = Math.sin(at * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
};

board.style.setProperty('--cols', COLS);
board.style.setProperty('--rows', ROWS);
let markup = '';
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    // Each face shows its slice of the whole picture through background-position.
    const px = `${((col / (COLS - 1)) * 100).toFixed(3)}%`;
    const py = `${(((row + 0.5) / (ROWS - 0.5)) * 100).toFixed(3)}%`;
    markup += `<div class="cell" style="--px:${px};--py:${py}"><span class="half hi is-next"></span><span class="half lo is-cur"></span><span class="flap"><span class="face hi is-cur"></span><span class="face lo is-next"></span></span></div>`;
  }
}
board.innerHTML = markup;
const flaps = gsap.utils.toArray('.flap', board);

const show = (at) => {
  board.style.setProperty('--cur', `url("${IMAGES[at]}")`);
  board.style.setProperty('--next', `url("${IMAGES[(at + 1) % IMAGES.length]}")`);
};
const setList = (showing) => {
  rows.forEach((row, at) => {
    row.classList.toggle('is-on', at === showing);
    row.querySelector('em').textContent = at === showing ? 'showing' : at === (showing + 1) % IMAGES.length ? 'next' : 'queued';
  });
};

const preload = (src) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = image.onerror = resolve;
    image.src = src;
  });
await Promise.all(IMAGES.map(preload));
let showing = 0;
let turning = false;
show(showing);

const turn = () => {
  if (turning) return;
  turning = true;
  show(showing);
  gsap.set(flaps, { rotationX: 0 });
  gsap.to(flaps, {
    rotationX: TURN,
    duration: FALL,
    ease: 'power2.in',
    delay: (at) => (at % COLS) * WAVE + jitter(at) * JITTER,
    onComplete: () => {
      showing = (showing + 1) % IMAGES.length;
      turning = false;
      setList(showing);
    },
  });
};
board.addEventListener('pointerenter', turn);
board.addEventListener('click', turn);
