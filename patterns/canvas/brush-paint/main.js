/**
 * Pressure-like brush on a 2D canvas. The tip trails the pointer on a lag, and the speed it
 * covers reads as pressure: a slow hand lays a wide, wet line, a quick flick thins into
 * separated bristles. Every frame stamps soft dabs along the new segment onto a sheet canvas
 * that is never cleared, so strokes layer like real ink.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 12; // how quickly the tip catches up with the pointer, per second
const SOFT = 380; // tip speed in px/s at which the brush sits between wet and dry
const MAX_RADIUS = 17; // px radius of the dabs under a resting hand
const MIN_RADIUS = 3.5; // px radius of the dabs under a fast flick
const INK = 0.45; // alpha of a single dab; overlapping dabs build the body of the stroke
const LOAD = 4.5; // how fast a dry brush fills once it touches the paper, per second
const BRISTLES = 9; // strands drawn beside the body of the stroke
const SWAY = [88, 54]; // px half-width and half-height of the figure-eight the brush wanders
const SWAY_RATE = 2.6; // radians per second along that figure-eight
const REST = 0.35; // seconds the pointer must rest before the brush starts to wander
const SUMI = '#16141a';
const PAPER = '#f3eddf';
const SEAL = '#d2361f';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const sheet = document.querySelector('[data-sheet]');
const cursor = document.querySelector('[data-cursor]');
const ink = sheet.getContext('2d');
const ui = cursor.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let seed = 5;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Each bristle keeps its place across the brush, its ink and its gauge for the whole session.
const strand = new Float32Array(BRISTLES);
const feed = new Float32Array(BRISTLES);
const gauge = new Float32Array(BRISTLES);
for (let i = 0; i < BRISTLES; i++) {
  strand[i] = (i / (BRISTLES - 1)) * 2 - 1 + (random() - 0.5) * 0.2;
  feed[i] = 0.45 + random() * 0.55;
  gauge[i] = 0.12 + random() * 0.12;
}

let width = 0;
let height = 0;
let unit = 1;
let anchor = [0.7, 0.5]; // centre of the opening circle, as a share of the sheet
let color = SUMI;
let travel = 0; // distance laid down by the current stroke, which drives the dry patches

const pointer = { x: 0, y: 0, still: 9, inside: false, down: false };
const tip = { x: 0, y: 0, px: 0, py: 0, speed: 0, radius: 8 };
let flow = 0; // ink in the brush, 0 (dry) to 1 (wet)
let sway = 0; // how much of the wander is mixed in
let phase = 0; // place along the figure-eight

// Stamp one segment of a stroke: a run of soft dots for the body, then a thinner run per
// bristle. Everything follows from speed and flow, so the opening artwork and live strokes
// share the same brush.
function lay(x0, y0, x1, y1, speed, wetness) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (length < 0.05 || wetness < 0.01) return;
  const wet = 1 / (1 + (speed / (SOFT * unit)) ** 2);
  const radius = (MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * wet * wet) * unit;
  const dry = 1 - wet;
  const nx = -dy / length;
  const ny = dx / length;
  ink.fillStyle = color;

  // Each dot is filled on its own so overlaps deepen the centre while the edges stay translucent.
  const dots = Math.max(1, Math.ceil(length / Math.max(1.1, radius * 0.4)));
  for (let i = 1; i <= dots; i++) {
    const at = i / dots;
    ink.globalAlpha = INK * wetness * (0.55 + 0.45 * wet);
    ink.beginPath();
    ink.arc(x0 + dx * at, y0 + dy * at, radius * (0.86 + 0.14 * random()), 0, TAU);
    ink.fill();
  }

  // Bristles melt into a slow stroke and stand apart as streaks on a fast one, thinning out
  // wherever the ink runs dry.
  const beads = Math.max(1, Math.ceil(length / Math.max(2, radius * 0.7)));
  for (let b = 0; b < BRISTLES; b++) {
    const shift = strand[b] * radius * (1.15 + 0.55 * dry);
    const load = 0.35 + 0.65 * Math.abs(Math.sin(travel * 0.035 + b * 2.1));
    for (let i = 0; i <= beads; i++) {
      const at = i / beads;
      ink.globalAlpha = INK * wetness * feed[b] * load * (0.2 + 0.8 * dry);
      ink.beginPath();
      ink.arc(x0 + dx * at + nx * shift, y0 + dy * at + ny * shift, Math.max(0.7, radius * gauge[b]), 0, TAU);
      ink.fill();
    }
  }
  travel += length;
  tip.radius = radius;
}

// The opening artwork: a circle brushed in one movement, slow and wet where it starts and thin
// and dry where it lifts away, then a few flecks and a seal.
function prime() {
  ink.clearRect(0, 0, width, height);
  color = SUMI;
  const ex = width * anchor[0];
  const ey = height * anchor[1];
  const R = Math.min(height * 0.27, width * 0.2);
  const start = -1.9;
  const sweep = 5.6;
  const total = R * sweep;
  const step = 3 * unit;
  let x = ex + Math.cos(start) * R;
  let y = ey + Math.sin(start) * R;
  travel = 0;
  for (let along = step; along <= total; along += step) {
    const u = along / total;
    const angle = start + sweep * u;
    const r = R * (1 + 0.018 * Math.sin(angle * 9) + 0.03 * u);
    const nextX = ex + Math.cos(angle) * r;
    const nextY = ey + Math.sin(angle) * r;
    lay(x, y, nextX, nextY, (110 + 1300 * u ** 3) * unit, u > 0.92 ? 1 - ((u - 0.92) / 0.08) * 0.7 : 1);
    x = nextX;
    y = nextY;
  }

  const endX = ex + Math.cos(start + sweep) * R;
  const endY = ey + Math.sin(start + sweep) * R;
  ink.fillStyle = SUMI;
  for (let i = 0; i < 9; i++) {
    ink.globalAlpha = 0.35 + random() * 0.5;
    ink.beginPath();
    ink.arc(endX + (random() - 0.5) * 96 * unit, endY + (random() - 0.5) * 96 * unit, (0.6 + random() * 1.7) * unit, 0, TAU);
    ink.fill();
  }

  const sx = ex + R * 0.98 + 36 * unit;
  const sy = ey + R * 0.72 + 12 * unit;
  const s = 30 * unit;
  ink.globalAlpha = 0.92;
  ink.fillStyle = SEAL;
  ink.beginPath();
  ink.roundRect(sx - s / 2, sy - s / 2, s, s, 3 * unit);
  ink.fill();
  ink.strokeStyle = PAPER;
  ink.lineWidth = 1.6 * unit;
  ink.strokeRect(sx - s * 0.3, sy - s * 0.3, s * 0.6, s * 0.6);
  ink.fillStyle = PAPER;
  ink.beginPath();
  ink.arc(sx + s * 0.06, sy - s * 0.08, s * 0.12, 0, TAU);
  ink.fill();
  ink.fillRect(sx - s * 0.2, sy + s * 0.1, s * 0.4, s * 0.1);
  ink.globalAlpha = 1;
  color = document.querySelector('.swatch.is-active').dataset.ink;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  for (const canvas of [sheet, cursor]) {
    canvas.width = Math.round(width * DPR);
    canvas.height = Math.round(height * DPR);
    canvas.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  unit = Math.max(0.6, Math.min(height / 720, width / 1280));
  anchor = width < 860 ? [0.5, 0.34] : [0.7, 0.5];
  seed = 5; // the same artwork after every resize
  prime();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const active = pointer.inside || pointer.down;
  pointer.still += dt;

  // While the brush is dry it sits exactly under the pointer, so entering the sheet never
  // flings a line across the page; the lag only begins once ink is flowing.
  const catchup = flow < 0.05 && !pointer.down ? 1 : 1 - Math.exp(-dt * FOLLOW);
  const wandering = active && !pointer.down && pointer.still > REST;
  sway += ((wandering ? 1 : 0) - sway) * (1 - Math.exp(-dt * 4));
  if (sway > 0.001) phase += dt * SWAY_RATE;
  const tx = pointer.x + Math.sin(phase) * SWAY[0] * unit * sway;
  const ty = pointer.y + Math.sin(phase * 2) * SWAY[1] * unit * sway;

  tip.px = tip.x;
  tip.py = tip.y;
  tip.x += (tx - tip.x) * catchup;
  tip.y += (ty - tip.y) * catchup;
  const moved = Math.hypot(tip.x - tip.px, tip.y - tip.py);
  tip.speed += (moved / Math.max(dt, 0.001) - tip.speed) * (1 - Math.exp(-dt * 20));
  flow += ((active ? 1 : 0) - flow) * (1 - Math.exp(-dt * (pointer.down ? 8 : LOAD)));
  if (active) lay(tip.px, tip.py, tip.x, tip.y, tip.speed, flow);
  ink.globalAlpha = 1;

  ui.clearRect(0, 0, width, height);
  if (active) {
    ui.strokeStyle = color;
    ui.lineWidth = 1;
    ui.globalAlpha = 0.35 + 0.65 * flow;
    ui.beginPath();
    ui.arc(tip.x, tip.y, Math.max(3, tip.radius), 0, TAU);
    ui.stroke();
    ui.globalAlpha = 0.5;
    ui.fillStyle = color;
    ui.beginPath();
    ui.arc(pointer.x, pointer.y, 2, 0, TAU);
    ui.fill();
    ui.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}

const place = (event) => {
  const rect = cursor.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
};
const within = (event) => {
  const rect = cursor.getBoundingClientRect();
  return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
};

cursor.addEventListener('pointerenter', (event) => {
  place(event);
  pointer.inside = true;
  pointer.down = event.buttons > 0;
  pointer.still = 0;
  tip.x = pointer.x;
  tip.y = pointer.y;
});
cursor.addEventListener('pointermove', (event) => {
  place(event);
  pointer.still = 0;
  pointer.down = event.buttons > 0;
});
cursor.addEventListener('pointerdown', (event) => {
  place(event);
  pointer.down = true;
  pointer.still = 0;
  cursor.setPointerCapture(event.pointerId);
});
cursor.addEventListener('pointerup', (event) => {
  pointer.down = false;
  pointer.inside = within(event);
});
cursor.addEventListener('pointercancel', () => {
  pointer.down = false;
});
cursor.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

for (const swatch of document.querySelectorAll('.swatch')) {
  swatch.addEventListener('click', () => {
    document.querySelector('.swatch.is-active').classList.remove('is-active');
    swatch.classList.add('is-active');
    color = swatch.dataset.ink;
  });
}
document.querySelector('[data-clear]').addEventListener('click', () => {
  seed = 5;
  prime();
});

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
