/**
 * Character flip sweep. Each glyph of the headline is a small two-faced tile: the front shows
 * the letter in ink, the back the same letter in accent, pre-rotated 180 degrees so it reads
 * correctly when the tile has flipped. When the pointer comes within reach of a tile's center
 * the tile eases toward rotateY(180deg); when the hand moves on it eases back. Sweeping across
 * a word sets off a travelling ripple of flips.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 92;        // px from a tile center at which it flips
const FLIP_SPEED = 6.5;  // per-second approach rate of the rotation (higher = snappier)
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const readout = document.querySelector('[data-readout]');

const tiles = [];

function build() {
  for (const line of lines) {
    const text = line.textContent;
    line.textContent = '';
    for (const glyph of text) {
      if (glyph === ' ') {
        const spacer = document.createElement('span');
        spacer.className = 'sp';
        line.appendChild(spacer);
        continue;
      }
      const tile = document.createElement('span');
      tile.className = 'tile';
      const front = document.createElement('span');
      front.className = 'face front';
      front.textContent = glyph;
      const back = document.createElement('span');
      back.className = 'face back';
      back.textContent = glyph;
      tile.append(front, back);
      line.appendChild(tile);
      tiles.push({ el: tile, x: 0, y: 0, rot: 0 });
    }
  }
}

function measure() {
  for (const t of tiles) {
    const r = t.el.getBoundingClientRect();
    t.x = r.left + r.width / 2;
    t.y = r.top + r.height / 2;
  }
}

document.fonts.ready.then(() => {
  build();
  measure();
  requestAnimationFrame(frame);
});
window.addEventListener('resize', measure);

let tx = -4000;
let ty = -4000;
window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

let last = performance.now();
let lastCount = -1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const reachSq = REACH * REACH;
  const step = Math.min(1, dt * FLIP_SPEED);
  let flipped = 0;
  for (const t of tiles) {
    const dx = t.x - tx;
    const dy = t.y - ty;
    const target = dx * dx + dy * dy < reachSq ? 180 : 0;
    t.rot += (target - t.rot) * step;
    if (Math.abs(target - t.rot) < 0.2) t.rot = target;
    t.el.style.transform = `rotateY(${t.rot.toFixed(2)}deg)`;
    if (t.rot > 90) flipped++;
  }
  if (flipped !== lastCount) {
    lastCount = flipped;
    readout.textContent = `flipped ${String(flipped).padStart(2, '0')} / ${String(tiles.length).padStart(2, '0')} · rotateY 180°`;
  }
  requestAnimationFrame(frame);
}
