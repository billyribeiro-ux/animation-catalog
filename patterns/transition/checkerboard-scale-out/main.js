/**
 * Checkerboard scale out: builds an 8x5 grid of 40 tiles mapped seamlessly to the outgoing
 * scene artwork, reveals the incoming view behind it, and scales every tile down to zero
 * in staggered diagonal beats with an alternating checkerboard parity offset.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // horizontal tile count
const ROWS = 5; // vertical tile count
const TILE_DURATION = 0.72; // seconds for each individual tile to scale down to zero
const DIAGONAL_STEP = 0.11; // seconds between successive diagonal waves (col + row)
const PARITY_OFFSET = 0.08; // extra beat separating odd/even checkerboard squares
const EASE = 'back.in(1.15)'; // crisp pop-in shrink curve for each tile
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const sceneArt = [
  { img: '/assets/abstract-06.jpg', tint: '#14121b' },
  { img: '/assets/abstract-01.jpg', tint: '#e9e1d2' },
];
const labels = ['Uncover Atelier Glow', 'Uncover Chromatic Tile'];

const tiles = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const el = document.createElement('div');
    const odd = (r + c) % 2 === 1;
    el.className = `tile ${odd ? 'tile--odd' : 'tile--even'}`;
    el.style.backgroundPosition = `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`;
    grid.appendChild(el);
    tiles.push({ el, r, c, odd });
  }
}

let current = 0;
let activeTimeline = null;

function setActiveView(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = labels[index];
}

function paintTilesFrom(index) {
  const { img, tint } = sceneArt[index];
  for (let i = 0; i < tiles.length; i++) {
    const el = tiles[i].el;
    el.style.backgroundColor = tint;
    el.style.backgroundImage = `url('${img}')`;
  }
}

function runCheckerboard() {
  if (activeTimeline) activeTimeline.kill();

  const outgoingIndex = current;
  const next = current === 0 ? 1 : 0;

  paintTilesFrom(outgoingIndex);
  tiles.forEach(({ el }) => gsap.set(el, { scale: 1, borderRadius: '0px', opacity: 1 }));
  grid.classList.add('is-active');

  // Swap the live view immediately beneath the 8x5 tile mask.
  current = next;
  setActiveView(current);

  activeTimeline = gsap.timeline({
    onComplete() {
      grid.classList.remove('is-active');
      activeTimeline = null;
    },
  });

  // Scale every tile to zero in staggered diagonal beats with checkerboard parity cadence.
  tiles.forEach(({ el, r, c, odd }) => {
    const delay = (r + c) * DIAGONAL_STEP + (odd ? PARITY_OFFSET : 0);
    activeTimeline.to(
      el,
      {
        scale: 0,
        borderRadius: '14px',
        duration: TILE_DURATION,
        ease: EASE,
      },
      delay,
    );
  });
}

trigger.addEventListener('click', runCheckerboard);
