/**
 * Domino tiles fall cascade transition.
 *
 * A wall of ivory dominoes rises tile by tile in a diagonal cascade until it covers the
 * old view, holds a beat, then topples toward the viewer in the same diagonal order.
 * Every fall uncovers one cell of the next page standing behind the wall, so the new view
 * is printed cell by cell as the dominoes go down. Both phases ride one GSAP timeline;
 * the tiles are parked with gsap.set so replays always start clean. A viewport resize
 * only repositions the tiles — it never resets a cascade that is playing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10;             // columns of tiles across the screen
const ROWS = 6;              // rows of tiles down the screen
const RISE = 0.3;            // seconds for one tile to stand up
const COVER_STAGGER = 0.03;  // seconds between tiles in the rising diagonal wave
const HOLD = 0.6;            // seconds the standing wall holds before the topple
const FALL = 0.7;            // seconds for one tile to topple flat
const TOPPLE_STAGGER = 0.06; // seconds between tiles in the falling diagonal wave
const SWAP_AT = 0.8;         // second the two views trade places behind the standing wall
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-dominoes]');
const societyView = document.querySelector('.view--society');
const midnightView = document.querySelector('.view--midnight');
const tiles = [];

// Dice layouts in half-local coordinates (u, v in 0..1 of one half of the face).
const DICE = {
  0: [],
  1: [[0.5, 0.5]],
  2: [[0.32, 0.3], [0.68, 0.7]],
  3: [[0.32, 0.28], [0.5, 0.5], [0.68, 0.72]],
  4: [[0.32, 0.28], [0.68, 0.28], [0.32, 0.72], [0.68, 0.72]],
  5: [[0.32, 0.28], [0.68, 0.28], [0.5, 0.5], [0.32, 0.72], [0.68, 0.72]],
  6: [[0.32, 0.26], [0.68, 0.26], [0.32, 0.5], [0.68, 0.5], [0.32, 0.74], [0.68, 0.74]],
};

function pip(u, v) {
  const pip = document.createElement('span');
  pip.className = 'pip';
  pip.style.left = `${u * 100}%`;
  pip.style.top = `${v * 100}%`;
  return pip;
}

function buildTiles() {
  stage.textContent = '';
  tiles.length = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      const face = document.createElement('div');
      face.className = 'face';
      const top = Math.floor(Math.random() * 7);
      const bottom = Math.floor(Math.random() * 7);
      DICE[top].forEach(([u, v]) => face.appendChild(pip(u, v * 0.5)));
      DICE[bottom].forEach(([u, v]) => face.appendChild(pip(u, 0.5 + v * 0.5)));
      tile.appendChild(face);
      stage.appendChild(tile);
      tiles.push({ el: tile, col, row });
    }
  }
  layoutTiles();
}

// Only ever touches position and size, never the animation state.
function layoutTiles() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cw = w / COLS;
  const ch = h / ROWS;
  tiles.forEach(({ el, col, row }) => {
    el.style.left = `${col * cw}px`;
    el.style.top = `${row * ch}px`;
    el.style.width = `${cw + 0.5}px`;
    el.style.height = `${ch + 0.5}px`;
  });
}

buildTiles();

function park() {
  gsap.set(tiles.map((t) => t.el), {
    rotationX: 90,
    autoAlpha: 0,
    y: 22,
    transformOrigin: '50% 100%',
  });
}

park();

function swapViews(toMidnight) {
  gsap.set(societyView, { autoAlpha: toMidnight ? 0 : 1 });
  gsap.set(midnightView, { autoAlpha: toMidnight ? 1 : 0 });
}

let played = false;
let tl = null;

function knock() {
  if (tl && tl.isActive()) return;
  played = true;
  park();
  swapViews(false);

  tl = gsap.timeline();
  tiles.forEach(({ el, col, row }) => {
    const wave = (col + row) * COVER_STAGGER + Math.random() * 0.02;
    tl.fromTo(
      el,
      { rotationX: 90, autoAlpha: 0, y: 22 },
      { rotationX: 0, autoAlpha: 1, y: 0, duration: RISE, ease: 'power2.out' },
      wave
    );
  });
  tiles.forEach(({ el, col, row }) => {
    const wave = HOLD + (col + row) * TOPPLE_STAGGER + Math.random() * 0.02;
    tl.to(el, { rotationX: 96, duration: FALL, ease: 'power2.in' }, wave);
    tl.to(el, { autoAlpha: 0, duration: 0.16, ease: 'none' }, wave + FALL * 0.66);
  });

  // The views trade places behind the standing wall, where nobody can see it.
  tl.set(societyView, { autoAlpha: 0 }, SWAP_AT);
  tl.set(midnightView, { autoAlpha: 1 }, SWAP_AT);
  tl.play();
}

function stackAgain() {
  if (tl) tl.pause(0);
  played = false;
  park();
  swapViews(false);
}

window.addEventListener('resize', () => {
  layoutTiles();
  if (!played) park();
});

document.querySelector('.knock-btn').addEventListener('click', knock);
document.querySelector('.back-btn').addEventListener('click', stackAgain);
