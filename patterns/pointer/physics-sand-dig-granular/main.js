/**
 * Granular sand pile. The tray is a falling-sand cellular automaton: each grain falls
 * straight down, or diagonally when blocked, so slopes relax into natural angles of repose.
 * The pointer digs grains out of the pile and throws a share of them into the air above the
 * dig, where they rain back down the face of the slope as an avalanche.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 6; // px per grain cell
const DIG_RADIUS = 12; // cells the dig clears
const EJECT = 0.4; // share of dug grains thrown into the air
const ITERATIONS = 2; // physics passes per frame
const COLORS = [
  // sand grain palette, RGB
  [236, 196, 126],
  [219, 169, 97],
  [197, 146, 78],
  [244, 216, 158],
];
// ---------------------------------------------------------------------------------------------

const tray = document.querySelector('[data-tray]');
const canvas = tray.querySelector('canvas');
const ctx = canvas.getContext('2d');
const dugOut = document.querySelector('[data-dug]');

const off = document.createElement('canvas');
const offCtx = off.getContext('2d');
let W = 1;
let H = 1;
let GW = 1;
let GH = 1;
let state = new Uint8Array(1);
let img = null;
let dug = 0;
const pointer = { x: 0, y: 0, moved: false, inside: false };

function layout() {
  W = Math.max(1, tray.clientWidth);
  H = Math.max(1, tray.clientHeight);
  canvas.width = W;
  canvas.height = H;
  GW = Math.ceil(W / CELL);
  GH = Math.ceil(H / CELL);
  off.width = GW;
  off.height = GH;
  img = offCtx.createImageData(GW, GH);
  state = new Uint8Array(GW * GH);
  seed();
}

function seed() {
  for (let x = 0; x < GW; x++) {
    const surface = Math.floor(
      GH * 0.74 - Math.sin((x / GW) * Math.PI) * GH * 0.36 + (Math.random() * 2 - 1) * 2
    );
    for (let y = Math.max(0, surface); y < GH; y++) {
      state[y * GW + x] = 1 + ((Math.random() * COLORS.length) | 0);
    }
  }
}

function dig(px, py) {
  const cx = px / CELL;
  const cy = py / CELL;
  const r = DIG_RADIUS;
  let thrown = 0;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (x < 0 || x >= GW || y < 0 || y >= GH) continue;
      const i = y * GW + x;
      const c = state[i];
      if (!c) continue;
      state[i] = 0;
      dug++;
      thrown++;
      if (Math.random() < EJECT) {
        const a = Math.random() * Math.PI * 2;
        const sx = Math.round(cx + Math.cos(a) * Math.random() * 3);
        const sy = Math.round(cy + dy * 0.2 - r - 1 - Math.random() * 5);
        if (sx >= 0 && sx < GW && sy >= 0 && sy < GH) {
          const j = sy * GW + sx;
          if (!state[j]) state[j] = c;
        }
      }
    }
  }
  if (thrown > 0) dugOut.textContent = `${dug.toLocaleString('en-US')} grains moved`;
}

function step() {
  const s = state;
  for (let y = GH - 2; y >= 0; y--) {
    const ltr = Math.random() < 0.5;
    for (let n = 0; n < GW; n++) {
      const x = ltr ? n : GW - 1 - n;
      const i = y * GW + x;
      const c = s[i];
      if (!c) continue;
      const below = i + GW;
      if (!s[below]) {
        s[below] = c;
        s[i] = 0;
        continue;
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      const xA = x + dir;
      if (xA >= 0 && xA < GW && !s[below + dir]) {
        s[below + dir] = c;
        s[i] = 0;
        continue;
      }
      const xB = x - dir;
      if (xB >= 0 && xB < GW && !s[below - dir]) {
        s[below - dir] = c;
        s[i] = 0;
      }
    }
  }
}

function render() {
  const data = img.data;
  data.fill(0);
  for (let i = 0; i < state.length; i++) {
    const c = state[i];
    if (!c) continue;
    const rgb = COLORS[c - 1];
    const o = i * 4;
    data[o] = rgb[0];
    data[o + 1] = rgb[1];
    data[o + 2] = rgb[2];
    data[o + 3] = 255;
  }
  offCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(off, 0, 0, GW, GH, 0, 0, W, H);
}

function frame() {
  if (pointer.inside && pointer.moved) {
    dig(pointer.x, pointer.y);
    pointer.moved = false;
  }
  for (let i = 0; i < ITERATIONS; i++) step();
  render();
  requestAnimationFrame(frame);
}

tray.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) * W) / rect.width;
  pointer.y = ((e.clientY - rect.top) * H) / rect.height;
  pointer.inside = true;
  pointer.moved = true;
});
tray.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

layout();
new ResizeObserver(layout).observe(tray);
requestAnimationFrame(frame);
