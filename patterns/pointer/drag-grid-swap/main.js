/**
 * Drag grid swap: drag any tile over another to swap their DOM positions and animate the
 * reflow with GSAP Flip. Hovering the grid also triggers gentle preview swaps.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Draggable, Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_DURATION = 0.55; // seconds for tiles to glide into their new slots
const SWAP_EASE = 'power3.inOut';
const HIT_THRESHOLD = '45%'; // overlap required before two tiles swap
const PREVIEW_INTERVAL = 0.65; // seconds between ambient swaps while hovered
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tiles = [...grid.querySelectorAll('.tile')];

let dragging = false;
let hoverTimer = null;
let swapStep = 0;

function swapNodes(a, b) {
  if (!a || !b || a === b) return;
  const state = Flip.getState(tiles);
  const aNext = a.nextSibling;
  const bNext = b.nextSibling;
  if (aNext === b) {
    grid.insertBefore(b, a);
  } else if (bNext === a) {
    grid.insertBefore(a, b);
  } else {
    grid.insertBefore(b, aNext);
    grid.insertBefore(a, bNext);
  }
  Flip.from(state, {
    duration: SWAP_DURATION,
    ease: SWAP_EASE,
    scale: true,
    overwrite: 'auto',
  });
}

tiles.forEach((tile) => {
  Draggable.create(tile, {
    bounds: grid,
    zIndexBoost: false,
    onPress() {
      dragging = true;
      stopPreview();
      tile.classList.add('is-dragging');
      gsap.to(tile, { scale: 1.04, duration: 0.2, ease: 'power2.out' });
    },
    onDrag() {
      const target = tiles.find((other) => other !== tile && this.hitTest(other, HIT_THRESHOLD));
      if (target) {
        swapNodes(tile, target);
      }
    },
    onRelease() {
      dragging = false;
      tile.classList.remove('is-dragging');
      gsap.to(tile, { x: 0, y: 0, scale: 1, duration: 0.35, ease: 'power3.out' });
    },
  });
});

function runPreviewSwap() {
  if (dragging) return;
  const current = [...grid.querySelectorAll('.tile')];
  const pairs = [
    [0, 4],
    [1, 5],
    [2, 3],
    [0, 2],
  ];
  const [i, j] = pairs[swapStep % pairs.length];
  swapStep += 1;
  swapNodes(current[i], current[j]);
}

function stopPreview() {
  if (hoverTimer) {
    hoverTimer.kill();
    hoverTimer = null;
  }
}

grid.addEventListener('pointerenter', () => {
  if (dragging || hoverTimer) return;
  runPreviewSwap();
  hoverTimer = gsap.delayedCall(PREVIEW_INTERVAL, function loop() {
    runPreviewSwap();
    hoverTimer = gsap.delayedCall(PREVIEW_INTERVAL, loop);
  });
});

grid.addEventListener('pointerleave', stopPreview);
