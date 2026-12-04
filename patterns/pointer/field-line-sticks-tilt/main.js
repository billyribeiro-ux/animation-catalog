/**
 * Hairline stick field. A grid of short vertical dashes leans away from the pointer with a
 * smooth falloff: near it the sticks tilt aside, lengthen, and swell from a 1px hairline to a
 * 3.4px stroke, inking in from a whisper to full black, with the closest strands tipping into
 * ultramarine. The lean passes smoothly through zero straight above or below the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 32; // px between sticks
const FIELD_RADIUS = 175; // px radius of the tilt falloff
const MAX_LEAN = 0.62; // radians the nearest sticks lean away, about 36°
const LEAN_REACH = 60; // px of horizontal offset needed for the full lean
const REST_LEN = 16; // stick length at rest, px
const MAX_LEN = 25; // stick length right under the pointer
const REST_WIDTH = 1; // stroke width at rest, px
const MAX_WIDTH = 3.4; // stroke width right under the pointer
const INK = '#1c1a16';
const BLUE = '#1d56d6';
const BLUE_T = 0.8; // proximity at which a stick tips into ultramarine
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');

const sticks = [];
let width = 0;
let height = 0;
let px = -1e4;
let py = -1e4;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  sticks.length = 0;
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  const ox = (width - (cols - 1) * SPACING) / 2;
  const oy = (height - (rows - 1) * SPACING) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      sticks.push({ x: ox + c * SPACING, y: oy + r * SPACING });
    }
  }
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) {
    px = -1e4;
    py = -1e4;
  }
});

const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function render() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  const active = px > -100;
  for (let i = 0; i < sticks.length; i++) {
    const s = sticks[i];
    const dx = s.x - px;
    const dy = s.y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const prox = active && dist < FIELD_RADIUS ? smooth(1 - dist / FIELD_RADIUS) : 0;
    const lean = MAX_LEAN * prox * clamp(dx / LEAN_REACH, -1, 1);
    const half = (REST_LEN + (MAX_LEN - REST_LEN) * prox) / 2;
    const ox = Math.sin(lean) * half;
    const oy = Math.cos(lean) * half;
    ctx.globalAlpha = 0.38 + 0.62 * prox;
    ctx.lineWidth = REST_WIDTH + (MAX_WIDTH - REST_WIDTH) * prox;
    ctx.strokeStyle = prox > BLUE_T ? BLUE : INK;
    ctx.beginPath();
    ctx.moveTo(s.x - ox, s.y - oy);
    ctx.lineTo(s.x + ox, s.y + oy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let previous = performance.now();
function frame(now) {
  previous = now;
  render();
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
