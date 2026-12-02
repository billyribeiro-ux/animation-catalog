/**
 * Metaballs with a goo filter. A 2D canvas draws plain circles and nothing more: an SVG filter
 * on the canvas blurs them and sharpens their alpha, so wherever two circles come close their
 * edges fuse into one liquid shape with a neck that stretches and snaps. The circles run on
 * paired orbits around a few group centres, so every group melts together and pulls apart again,
 * endlessly. The pointer is one more ball.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 13; // px: blur of the goo filter; larger gives fatter, stickier necks
const PULSE = 0.05; // how much each ball breathes, as a share of its radius
const POINTER_RADIUS = 46; // px: radius of the pointer's ball
const POINTER_COLOR = '#ff7a59';
const DPR_CAP = 1.5;
// Each ball: [centre x, centre y, radius, orbit radius, orbit speed, phase, colour]. Centres are
// shares of the hero's width and height, radii are shares of its height, speeds are rad/s. Balls
// that share a centre drift together into one shape and pull apart as their orbits fall out of
// step: counter-rotating pairs meet twice per orbit, a satellite pinches off and is reabsorbed.
const BALLS = [
  // top right: fused at first, then pulling apart
  [0.7, 0.32, 0.13, 0.15, 0.9, 2.2, 0],
  [0.7, 0.32, 0.1, 0.14, -0.9, 1.27, 1],
  // top left: touching, melting into one
  [0.32, 0.26, 0.11, 0.13, 1.1, 5.2, 2],
  [0.32, 0.26, 0.12, 0.12, -1.1, 1.12, 3],
  // bottom middle: a large ball with a satellite that pinches off and rejoins
  [0.58, 0.78, 0.15, 0.035, -0.5, 1.0, 4],
  [0.58, 0.78, 0.06, 0.19, 1.0, Math.PI, 5],
  // bottom right: a pair that merges
  [0.9, 0.72, 0.09, 0.1, 0.7, 0, 6],
  [0.9, 0.72, 0.08, 0.105, -0.45, 2.0, 7],
  // wanderers
  [0.44, 0.62, 0.07, 0.16, 0.5, 2.6, 8],
  [0.52, 0.14, 0.05, 0.05, -0.8, 1.2, 9],
];
const COLORS = ['#ffc9b3', '#ffdccb', '#bfe8d9', '#d2f0e6', '#ffe39a', '#fff0c2', '#d8ccff', '#e6ddff', '#bcd8ff', '#ffb4a2'];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

document.querySelector('[data-blur]').setAttribute('stdDeviation', BLUR);

let W = 1;
let H = 1;
function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const pointer = { x: 0, y: 0, weight: 0, on: false };
window.addEventListener(
  'pointermove',
  (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.on = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.on = false;
});
window.addEventListener('blur', () => {
  pointer.on = false;
});

const started = performance.now();
let last = started;
let time = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  // Orbits follow the clock, not the frame count, so the choreography holds at any frame rate.
  time = (now - started) / 1000;
  pointer.weight += ((pointer.on ? 1 : 0) - pointer.weight) * (1 - Math.exp(-dt * 8));

  ctx.clearRect(0, 0, W, H);
  for (let at = 0; at < BALLS.length; at++) {
    const ball = BALLS[at];
    const phase = ball[4] * time + ball[5];
    const reach = ball[3] * H;
    const radius = ball[2] * H * (1 + PULSE * Math.sin(time * 0.9 + at * 1.7));
    ctx.fillStyle = COLORS[ball[6]];
    ctx.beginPath();
    ctx.arc(ball[0] * W + Math.cos(phase) * reach, ball[1] * H + Math.sin(phase) * reach, radius, 0, TAU);
    ctx.fill();
  }
  if (pointer.weight > 0.01) {
    ctx.globalAlpha = pointer.weight;
    ctx.fillStyle = POINTER_COLOR;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, POINTER_RADIUS * pointer.weight, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
