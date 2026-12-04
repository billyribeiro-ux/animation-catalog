/**
 * Isometric tile lift. A CSS-3D board is rotated into an isometric plane; each plot's lift
 * is a gaussian falloff of its screen distance to the pointer, eased per frame, while a
 * crisp paper shadow slides diagonally and fades underneath the rising tile. Building
 * blocks carry their own wall faces and lift with them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FALLOFF = 120;  // px of screen distance over which the lift wave decays
const LIFT_PLOT = 30; // px a plain plot rises at the wave peak
const LIFT_BLOCK = 14;// extra px a building block rises
const LIFT_WATER = 6; // px water rises (it stays nearly flat)
const FOLLOW = 0.16;  // lift lerp per frame
const STEP = 76;      // px between cell origins
const MAP = [
  '..ww..b.',
  '..ww....',
  '...b.pp.',
  'rrrrrrrr',
  '.b...b..',
  '...p.b..',
  '.ww.....',
  '.www.b..',
];
const TONE_TOP = { plaster: '#f8f4ea', terra: '#d97e52', slate: '#8593a4' };
const TYPES = {
  '.': { bg: ['#f5efe1', '#efe8d6'], base: 0, cap: LIFT_PLOT },
  r: { bg: ['#e2dac6', '#e2dac6'], base: 0, cap: LIFT_PLOT },
  p: { bg: ['#c9d8b6', '#c3d2ae'], base: 0, cap: LIFT_PLOT },
  w: { bg: ['#a9cbdd', '#a2c5d8'], base: -8, cap: LIFT_WATER },
  b: { bg: ['#f8f4ea', '#f8f4ea'], base: 0, cap: LIFT_BLOCK },
};
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const cells = [];

for (let r = 0; r < MAP.length; r++) {
  for (let c = 0; c < MAP[r].length; c++) {
    const kind = MAP[r][c];
    const spec = TYPES[kind];
    const tone = ['plaster', 'terra', 'slate'][(r + c) % 3];
    const height = kind === 'b' ? 30 + ((r * 7 + c * 13) % 4) * 12 : 0;

    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.left = `${c * STEP + 4}px`;
    cell.style.top = `${r * STEP + 4}px`;

    const shadow = document.createElement('div');
    shadow.className = 'shadow';

    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.background = kind === 'b' ? TONE_TOP[tone] : spec.bg[(r + c) % 2];
    if (kind === 'w') tile.classList.add('water');
    if (kind === 'b') {
      tile.style.setProperty('--h', `${height}px`);
      const south = document.createElement('div');
      south.className = `face south ${tone}-s`;
      const east = document.createElement('div');
      east.className = `face east ${tone}-e`;
      tile.append(south, east);
    }

    cell.append(shadow, tile);
    board.append(cell);
    cells.push({ cell, tile, shadow, cx: 0, cy: 0, base: spec.base, cap: spec.cap, cur: spec.base });
  }
}

function measure() {
  for (const item of cells) {
    const r = item.cell.getBoundingClientRect();
    item.cx = r.left + r.width / 2;
    item.cy = r.top + r.height / 2;
  }
}
measure();
window.addEventListener('resize', measure);

let px = window.innerWidth / 2;
let py = window.innerHeight * 0.54;
window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function frame() {
  for (const item of cells) {
    const d = Math.hypot(px - item.cx, py - item.cy);
    const wave = Math.exp(-((d / FALLOFF) ** 2));
    const target = item.base + item.cap * wave;
    item.cur += (target - item.cur) * FOLLOW;
    const lift = Math.max(0, item.cur - item.base);
    item.tile.style.transform = `translateZ(${item.cur.toFixed(1)}px)`;
    item.shadow.style.transform =
      `translate(${(-lift * 0.34).toFixed(1)}px, ${(-lift * 0.34).toFixed(1)}px) scale(${(1 + lift * 0.004).toFixed(3)})`;
    item.shadow.style.opacity = Math.max(0.4, 1 - lift * 0.016).toFixed(3);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
