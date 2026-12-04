/**
 * Lights Out. Clicking a cell toggles its plus-shaped neighbourhood; the goal is an all-dark
 * board. Toggles are scheduled with a small stagger so the cross ripples outward, and every
 * cell eases its brightness toward its target, so the board always reads as a simulation.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N = 5; // cells per side
const SCRAMBLE_PRESS = 5; // cross presses used to seed the first board (grows each solve)
const STAGGER = 0.07; // seconds between the arms of one cross
const SCRAMBLE_GAP = 0.3; // seconds between seeding presses
const GLOW_SPEED = 10; // how fast a cell eases to its new brightness (per second)
const SEED_START = 0.55; // seconds before the first seeding press
const SOLVE_HOLD = 2.2; // seconds of celebration before the next scramble
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-board]');
const ctx = canvas.getContext('2d');
const movesEl = document.querySelector('[data-moves]');
const litEl = document.querySelector('[data-lit]');
const stateEl = document.querySelector('[data-state]');
const noEl = document.querySelector('[data-no]');
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

let S = 100;
let now = 0;
let cells = [];
let pending = []; // { i, at } toggles scheduled by presses and scrambles
let auto = []; // { i, at } seeding presses still to run
let moves = 0;
let puzzle = 1;
let seeded = false;
let solvedAt = -10;
let hover = -1;

function layout() {
  S = Math.max(80, stage.clientWidth);
  canvas.width = Math.round(S * dpr);
  canvas.height = Math.round(S * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

// glow sprite: one radial gradient, built once, blitted per lit cell
const sprite = document.createElement('canvas');
sprite.width = 256;
sprite.height = 256;
{
  const sc = sprite.getContext('2d');
  const g = sc.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(242, 169, 59, 0.6)');
  g.addColorStop(1, 'rgba(242, 169, 59, 0)');
  sc.fillStyle = g;
  sc.fillRect(0, 0, 256, 256);
}

function cross(i) {
  const out = [i];
  if (i >= N) out.push(i - N);
  if (i < N * N - N) out.push(i + N);
  if (i % N > 0) out.push(i - 1);
  if (i % N < N - 1) out.push(i + 1);
  return out;
}
function press(i, t, isAuto) {
  const list = cross(i);
  for (let k = 0; k < list.length; k++) {
    pending.push({ i: list[k], at: t + k * STAGGER });
  }
  if (!isAuto) {
    moves++;
    movesEl.textContent = String(moves);
    ripples.push({ i, at: t });
  }
}
function seedPresses(count) {
  auto = [];
  for (let k = 0; k < count; k++) auto.push({ i: (Math.random() * N * N) | 0, at: now + SEED_START + k * SCRAMBLE_GAP });
  seeded = false;
  stateEl.textContent = 'seeding';
}
function scrambleLater(t) {
  auto = [];
  for (let k = 0; k < SCRAMBLE_PRESS - 1 + puzzle; k++) {
    auto.push({ i: (Math.random() * N * N) | 0, at: t + k * SCRAMBLE_GAP });
  }
  seeded = false;
}
function reseed() {
  cells = [];
  for (let i = 0; i < N * N; i++) cells.push({ lit: 0, b: 0, ph: (i % N) * 0.7 + Math.floor(i / N) * 0.4 });
  moves = 0;
  movesEl.textContent = '0';
  seedPresses(SCRAMBLE_PRESS - 1 + puzzle);
}
const ripples = [];

canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  const pitch = S / N;
  const col = Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - r.left) / r.width * S) / pitch)));
  const row = Math.max(0, Math.min(N - 1, Math.floor(((e.clientY - r.top) / r.height * S) / pitch)));
  hover = row * N + col;
});
canvas.addEventListener('pointerleave', () => {
  hover = -1;
});
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  const pitch = S / N;
  const col = Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - r.left) / r.width * S) / pitch)));
  const row = Math.max(0, Math.min(N - 1, Math.floor(((e.clientY - r.top) / r.height * S) / pitch)));
  press(row * N + col, now, false);
});

reseed();

function step(dt) {
  for (let k = 0; k < auto.length; k++) {
    if (now >= auto[k].at) {
      press(auto[k].i, auto[k].at, true);
      auto.splice(k, 1);
      k--;
    }
  }
  let w = 0;
  for (let k = 0; k < pending.length; k++) {
    const job = pending[k];
    if (now >= job.at) {
      const cell = cells[job.i];
      cell.lit = cell.lit ? 0 : 1;
    } else {
      pending[w++] = job;
    }
  }
  pending.length = w;
  if (!seeded && auto.length === 0 && pending.length === 0) {
    seeded = true;
    stateEl.textContent = 'your move';
  }
  let lit = 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    cell.b += (cell.lit - cell.b) * Math.min(1, dt * GLOW_SPEED);
    if (cell.lit) lit++;
  }
  litEl.textContent = String(lit);
  if (seeded && lit === 0 && solvedAt < 0) {
    solvedAt = now;
    puzzle++;
    noEl.textContent = 'No. ' + String(puzzle).padStart(2, '0');
    stateEl.textContent = 'dark — solved in ' + moves;
    scrambleLater(now + SOLVE_HOLD);
  }
  if (solvedAt > 0 && now >= solvedAt + SOLVE_HOLD) {
    solvedAt = -10;
    moves = 0;
    movesEl.textContent = '0';
  }
  let rw = 0;
  for (let k = 0; k < ripples.length; k++) {
    if (now - ripples[k].at < 0.55) ripples[rw++] = ripples[k];
  }
  ripples.length = rw;
}

function render() {
  ctx.clearRect(0, 0, S, S);
  const pad = S * 0.02;
  ctx.beginPath();
  ctx.roundRect(0, 0, S, S, Math.max(10, S * 0.025));
  ctx.fillStyle = '#e7e1d3';
  ctx.fill();
  ctx.strokeStyle = 'rgba(25,23,19,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const pitch = (S - pad * 2) / N;
  const size = pitch * 0.84;
  const off = (pitch - size) / 2;
  const waveP = solvedAt > 0 ? (now - solvedAt) / 0.5 : -1;
  for (let i = 0; i < cells.length; i++) {
    const col = i % N;
    const row = Math.floor(i / N);
    const x = pad + col * pitch + off;
    const y = pad + row * pitch + off;
    const cell = cells[i];
    let glowA = cell.b * (0.72 + 0.08 * Math.sin(now * 2 + cell.ph));
    if (waveP >= 0 && waveP < 4) {
      glowA += Math.max(0, 1 - Math.abs((col + row) / 8 - waveP)) * 0.4;
    }
    const r = Math.round(35 + (242 - 35) * cell.b);
    const g = Math.round(38 + (169 - 38) * cell.b);
    const b = Math.round(45 + (59 - 45) * cell.b);
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, size * 0.18);
    ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
    ctx.fill();
    if (glowA > 0.02) {
      const gs = size * 2.3;
      ctx.globalAlpha = Math.min(1, glowA);
      ctx.drawImage(sprite, x + size / 2 - gs / 2, y + size / 2 - gs / 2, gs, gs);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.roundRect(x + size * 0.14, y + size * 0.14, size * 0.72, size * 0.72, size * 0.14);
      ctx.fillStyle = 'rgba(255, 224, 150,' + (0.5 * Math.min(1, glowA)).toFixed(3) + ')';
      ctx.fill();
    }
    if (i === hover) {
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, size * 0.18);
      ctx.strokeStyle = 'rgba(25,23,19,0.4)';
      ctx.stroke();
    }
  }
  for (let k = 0; k < ripples.length; k++) {
    const rip = ripples[k];
    const age = now - rip.at;
    const p = age / 0.55;
    const cx = pad + (rip.i % N) * pitch + pitch / 2;
    const cy = pad + Math.floor(rip.i / N) * pitch + pitch / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + age * 320, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(208, 122, 31,' + (0.45 * (1 - p)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

let lastMs = 0;
function frame(ms) {
  const dt = lastMs ? Math.min(0.1, Math.max(0.001, (ms - lastMs) / 1000)) : 0.016;
  lastMs = ms;
  now = ms / 1000;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
