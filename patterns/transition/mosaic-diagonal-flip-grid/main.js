/**
 * Mosaic diagonal flip grid: a 6x4 matrix of double-sided 3D tiles flips in synchronized
 * anti-diagonal beats (col + row = constant) to reveal the incoming palette view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal tile columns
const ROWS = 4; // vertical tile rows
const TILE_DURATION = 0.6; // seconds for a single tile to rotate 180 degrees
const BEAT_STAGGER = 0.065; // seconds between successive anti-diagonal waves
const LIFT_Z = 48; // peak 3D forward lift in px while a tile passes through 90 degrees
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const palettes = [...document.querySelectorAll('[data-palette]')];
const mosaic = document.querySelector('[data-mosaic]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Flip to Kiln Palette', 'Flip to Forest Palette'];
let current = 0;
let busy = false;

mosaic.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
mosaic.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

function makeFace(sourceView, col, row, className) {
  const face = document.createElement('div');
  face.className = `tile-face ${className}`;
  const slice = document.createElement('div');
  slice.className = 'tile-slice';
  slice.style.width = `${COLS * 100}%`;
  slice.style.height = `${ROWS * 100}%`;
  slice.style.left = `${-col * 100}%`;
  slice.style.top = `${-row * 100}%`;

  const clone = sourceView.cloneNode(true);
  clone.classList.add('is-active');
  clone.removeAttribute('data-palette');
  slice.appendChild(clone);
  face.appendChild(slice);
  return face;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = palettes[current];
  const incoming = palettes[next];
  mosaic.innerHTML = '';

  const beats = Array.from({ length: COLS + ROWS - 1 }, () => []);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.appendChild(makeFace(outgoing, col, row, 'tile-face--front'));
      tile.appendChild(makeFace(incoming, col, row, 'tile-face--back'));
      mosaic.appendChild(tile);
      beats[col + row].push(tile);
    }
  }

  gsap.set(mosaic, { visibility: 'visible' });

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(mosaic, { visibility: 'hidden' });
      mosaic.innerHTML = '';
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-alt', current === 1);
      busy = false;
    },
  });

  beats.forEach((group, beatIndex) => {
    const start = beatIndex * BEAT_STAGGER;
    tl.to(
      group,
      {
        rotateY: 180,
        duration: TILE_DURATION,
        ease: EASE,
      },
      start
    )
      .to(
        group,
        {
          z: LIFT_Z,
          scale: 0.94,
          duration: TILE_DURATION * 0.5,
          ease: 'power2.out',
        },
        start
      )
      .to(
        group,
        {
          z: 0,
          scale: 1,
          duration: TILE_DURATION * 0.5,
          ease: 'power2.in',
        },
        start + TILE_DURATION * 0.5
      );
  });
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
