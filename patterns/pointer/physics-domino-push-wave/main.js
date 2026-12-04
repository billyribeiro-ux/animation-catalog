/**
 * Domino push wave.
 *
 * A row of twelve upright domino tiles, each a damped rotational spring that leans away from
 * the pointer while it is near (target angle set by proximity and pointer speed) and coupled
 * to its neighbours through a Laplacian term, so a sweep sends a visible wave down the row.
 * Tiles are DOM nodes transformed per frame; the shadows react to each tile's lean.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILES = 12; // tiles in the row
const GAP = 26; // px between tiles
const LEAN = 0.8; // rad a tile leans at full push
const PUSH_RADIUS = 270; // pointer reach, px
const SPEED_GAIN = 1.5; // extra lean at high pointer speed
const SPRING_STIFF = 26; // return stiffness
const SPRING_DAMP = 7.5; // rotational damping
const COUPLE = 38; // neighbour coupling strength (the wave)
const SWAY = 0.028; // rad of idle sway
// ----------------------------------------------------------------------------------------------

const PIPS = {
  1: [[50, 50]],
  2: [[27, 25], [73, 75]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[27, 25], [73, 25], [27, 75], [73, 75]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[27, 22], [73, 22], [27, 50], [73, 50], [27, 78], [73, 78]],
};

const stage = document.querySelector('.stage');
const wall = document.querySelector('[data-wall]');
const stirringOut = document.querySelector('[data-stirring]');

const slots = [];
const tiles = [];
const shades = [];
const values = [];
const lean = new Float32Array(TILES);
const leanV = new Float32Array(TILES);
let tileW = 60;
let tileH = 120;
let floorY = 0;
let centerX = [];
let centerY = 0;

const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, lastT: 0 };

function buildDominoes() {
  const rand = (seed => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  })(11);
  for (let i = 0; i < TILES; i++) {
    values.push([1 + Math.floor(rand() * 6), 1 + Math.floor(rand() * 6)]);
    const slot = document.createElement('div');
    slot.className = 'slot';
    const tile = document.createElement('div');
    tile.className = 'tile';
    for (const halfClass of ['half top', 'half bottom']) {
      const half = document.createElement('div');
      half.className = halfClass;
      const value = values[i][halfClass.includes('top') ? 0 : 1];
      for (const [px, py] of PIPS[value]) {
        const pip = document.createElement('span');
        pip.className = 'pip';
        pip.style.left = `${px}%`;
        pip.style.top = `${py}%`;
        half.appendChild(pip);
      }
      tile.appendChild(half);
    }
    const divider = document.createElement('div');
    divider.className = 'divider';
    tile.appendChild(divider);
    const shade = document.createElement('div');
    shade.className = 'shade';
    wall.appendChild(slot);
    slot.appendChild(tile);
    wall.appendChild(shade);
    slots.push(slot);
    tiles.push(tile);
    shades.push(shade);
  }
}

function layout() {
  const W = Math.max(1, stage.clientWidth);
  const H = Math.max(1, stage.clientHeight);
  const avail = W * 0.88;
  tileW = Math.max(40, Math.min(78, (avail - (TILES - 1) * GAP) / TILES));
  tileH = tileW * 2;
  floorY = H * 0.7;
  const rowW = TILES * tileW + (TILES - 1) * GAP;
  const startX = (W - rowW) / 2;
  centerX = [];
  for (let i = 0; i < TILES; i++) {
    const left = startX + i * (tileW + GAP);
    slots[i].style.left = `${left}px`;
    slots[i].style.top = `${floorY - tileH}px`;
    slots[i].style.width = `${tileW}px`;
    slots[i].style.height = `${tileH}px`;
    shades[i].style.left = `${left + 4}px`;
    shades[i].style.top = `${floorY - 7}px`;
    shades[i].style.width = `${tileW - 8}px`;
    centerX.push(left + tileW / 2);
  }
  centerY = floorY - tileH * 0.5;
}

function step(dt, t) {
  let stirring = 0;
  for (let i = 0; i < TILES; i++) {
    let target = Math.sin(t * 1.15 + i * 0.55) * SWAY;
    if (pointer.x > -9000) {
      const dx = centerX[i] - pointer.x;
      const dy = centerY - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < PUSH_RADIUS) {
        const falloff = 1 - d / PUSH_RADIUS;
        const s = falloff * falloff;
        const dir = dx === 0 ? 1 : Math.sign(dx);
        const speedFactor = 0.35 + Math.min(SPEED_GAIN, (Math.hypot(pointer.vx, pointer.vy) / 900) * 0.75);
        target += dir * LEAN * s * speedFactor;
      }
    }
    const aL = lean[Math.max(0, i - 1)];
    const aR = lean[Math.min(TILES - 1, i + 1)];
    const acc = (target - lean[i]) * SPRING_STIFF - leanV[i] * SPRING_DAMP + (aL + aR - 2 * lean[i]) * COUPLE;
    leanV[i] += acc * dt;
    lean[i] += leanV[i] * dt;
    if (Math.abs(lean[i]) > 0.07) stirring++;
  }
  return stirring;
}

function draw() {
  for (let i = 0; i < TILES; i++) {
    const deg = lean[i] * (180 / Math.PI);
    tiles[i].style.transform = `rotateY(${(deg * 0.38).toFixed(2)}deg) rotate(${deg.toFixed(2)}deg)`;
    const a = Math.abs(lean[i]);
    shades[i].style.opacity = String(Math.max(0.1, 0.5 - a * 0.5));
    shades[i].style.transform = `scaleX(${(1 + a * 0.55).toFixed(3)})`;
  }
}

let last = performance.now();
let tick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const decay = Math.exp(-4 * dt);
  pointer.vx *= decay;
  pointer.vy *= decay;
  const stirring = step(dt, t);
  draw();
  tick++;
  if (tick % 10 === 0) stirringOut.textContent = String(stirring);
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  if (pointer.x > -9000) {
    pointer.vx = Math.max(-3200, Math.min(3200, (event.clientX - pointer.x) / dt));
    pointer.vy = Math.max(-3200, Math.min(3200, (event.clientY - pointer.y) / dt));
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', layout);

buildDominoes();
layout();
requestAnimationFrame(frame);
