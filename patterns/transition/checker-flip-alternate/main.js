/**
 * Checker flip alternate.
 *
 * Slices the outgoing and incoming views onto the front and back faces of a 3D checkerboard
 * tile grid and flips even tiles on beat one and odd tiles on beat two.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal checkerboard columns
const ROWS = 4; // vertical checkerboard rows
const TILE_DURATION = 0.88; // seconds for a single tile to rotate 180 degrees
const BEAT_GAP = 0.82; // seconds between the even-tile beat and the odd-tile beat
const MICRO_STAGGER = 0.032; // subtle diagonal stagger within each parity beat
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const checkerLayer = document.querySelector('[data-checker]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Flip Checker Grid', 'Flip Back to Series I'];
let activeIndex = 0;
let timeline = null;

function setResting(index) {
  const other = 1 - index;
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  checkerLayer.style.visibility = 'hidden';
  checkerLayer.innerHTML = '';
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-light', index === 1);
}

function makeSliceClone(viewEl, leftPx, topPx, stageW, stageH) {
  const clone = viewEl.cloneNode(true);
  clone.removeAttribute('data-view');
  clone.style.position = 'absolute';
  clone.style.left = `${-leftPx}px`;
  clone.style.top = `${-topPx}px`;
  clone.style.width = `${stageW}px`;
  clone.style.height = `${stageH}px`;
  clone.style.opacity = '1';
  clone.style.visibility = 'visible';
  return clone;
}

function buildChecker(outgoingEl, incomingEl) {
  const stageW = stage.clientWidth;
  const stageH = stage.clientHeight;
  const tileW = stageW / COLS;
  const tileH = stageH / ROWS;

  checkerLayer.innerHTML = '';
  const evenTiles = [];
  const oddTiles = [];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const leftPx = c * tileW;
      const topPx = r * tileH;

      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.left = `${leftPx}px`;
      tile.style.top = `${topPx}px`;
      tile.style.width = `${tileW + 0.8}px`;
      tile.style.height = `${tileH + 0.8}px`;

      const inner = document.createElement('div');
      inner.className = 'tile-inner';

      const front = document.createElement('div');
      front.className = 'tile-face tile-front';
      front.appendChild(makeSliceClone(outgoingEl, leftPx, topPx, stageW, stageH));

      const back = document.createElement('div');
      back.className = 'tile-face tile-back';
      back.appendChild(makeSliceClone(incomingEl, leftPx, topPx, stageW, stageH));

      inner.appendChild(front);
      inner.appendChild(back);
      tile.appendChild(inner);
      checkerLayer.appendChild(tile);

      const entry = { inner, diag: r + c };
      if ((r + c) % 2 === 0) evenTiles.push(entry);
      else oddTiles.push(entry);
    }
  }
  return { evenTiles, oddTiles };
}

function flipChecker() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const { evenTiles, oddTiles } = buildChecker(outgoing, incoming);

  checkerLayer.style.visibility = 'visible';
  gsap.set(outgoing, { autoAlpha: 0 });
  gsap.set(incoming, { autoAlpha: 0 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  // Beat 1: even checkerboard tiles flip 180 degrees.
  evenTiles.forEach(({ inner, diag }) => {
    timeline.to(
      inner,
      { rotationY: 180, duration: TILE_DURATION, ease: EASE },
      diag * MICRO_STAGGER
    );
  });

  // Beat 2: odd checkerboard tiles flip 180 degrees after the beat gap.
  oddTiles.forEach(({ inner, diag }) => {
    timeline.to(
      inner,
      { rotationY: 180, duration: TILE_DURATION, ease: EASE },
      BEAT_GAP + diag * MICRO_STAGGER
    );
  });

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-light', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', flipChecker);
window.addEventListener('resize', () => {
  if (!timeline || !timeline.isActive()) setResting(activeIndex);
});
