/**
 * 8x5 tile scale wave transition (left-to-right).
 *
 * Splits the viewport into an 8x5 grid of square tiles. On click, each tile shrinks down
 * in a left-to-right column wave to reveal the dark grid substrate, swaps to the incoming
 * scene slice at its minimum scale, and regrows seamlessly into the next view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // horizontal tile count
const ROWS = 5; // vertical tile count
const SHRINK_DURATION = 0.48; // seconds for a tile to shrink toward center
const GROW_DURATION = 0.54; // seconds for a tile to regrow into the incoming view
const COL_STAGGER = 0.11; // seconds between successive columns left-to-right
const ROW_STAGGER = 0.025; // subtle vertical ripple within each column
const SHRINK_SCALE = 0.03; // minimum scale at the swap beat
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const tileStage = document.querySelector('[data-tile-stage]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const plateLabel = document.querySelector('[data-plate]');

let activeIndex = 0;
let animating = false;

function buildTiles(fromIndex, toIndex) {
  tileStage.innerHTML = '';
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cellW = w / COLS;
  const cellH = h / ROWS;
  const fromSrc = scenes[fromIndex];
  const toSrc = scenes[toIndex];
  const tiles = [];

  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const left = Math.floor(col * cellW);
      const top = Math.floor(row * cellH);
      const width = Math.ceil((col + 1) * cellW) - left + 1;
      const height = Math.ceil((row + 1) * cellH) - top + 1;

      const cell = document.createElement('div');
      cell.className = 'tile-cell';
      cell.style.left = `${left}px`;
      cell.style.top = `${top}px`;
      cell.style.width = `${width}px`;
      cell.style.height = `${height}px`;

      const inner = document.createElement('div');
      inner.className = 'tile-inner';
      inner.style.transform = `translate3d(${-left}px, ${-top}px, 0)`;

      const outClone = fromSrc.cloneNode(true);
      outClone.classList.add('is-active');
      const inClone = toSrc.cloneNode(true);
      inClone.classList.remove('is-active');

      inner.appendChild(outClone);
      inner.appendChild(inClone);
      cell.appendChild(inner);
      tileStage.appendChild(cell);

      tiles.push({ cell, outClone, inClone, col, row });
    }
  }
  return tiles;
}

function runWave() {
  if (animating) return;
  animating = true;

  const nextIndex = (activeIndex + 1) % scenes.length;
  const tiles = buildTiles(activeIndex, nextIndex);
  tileStage.classList.add('is-running');

  plateLabel.textContent = nextIndex === 0 ? 'Plate 01 / 02' : 'Plate 02 / 02';
  btnLabel.textContent = nextIndex === 0 ? 'Wave to Plate 02 →' : 'Wave to Plate 01 →';
  trigger.classList.toggle('is-bone', nextIndex === 1);

  const tl = gsap.timeline({
    onComplete() {
      scenes[activeIndex].classList.remove('is-active');
      scenes[nextIndex].classList.add('is-active');
      activeIndex = nextIndex;
      tileStage.classList.remove('is-running');
      tileStage.innerHTML = '';
      animating = false;
    },
  });

  tiles.forEach(({ cell, outClone, inClone, col, row }) => {
    const start = col * COL_STAGGER + row * ROW_STAGGER;
    tl.to(
      cell,
      {
        scale: SHRINK_SCALE,
        borderRadius: '10px',
        duration: SHRINK_DURATION,
        ease: 'power2.in',
      },
      start
    )
      .call(
        () => {
          outClone.classList.remove('is-active');
          inClone.classList.add('is-active');
        },
        null,
        start + SHRINK_DURATION
      )
      .to(
        cell,
        {
          scale: 1,
          borderRadius: '0px',
          duration: GROW_DURATION,
          ease: 'power2.out',
        },
        start + SHRINK_DURATION
      );
  });
}

trigger.addEventListener('click', runWave);
