/**
 * Kaleidoscope. A handful of shapes drift through one narrow wedge; that wedge is stamped
 * 2 × FOLD times around a centre, every other copy mirrored, which is exactly how two mirrors
 * behave. The pointer's position is folded into the same wedge (gsap.quickTo eases it there)
 * and the shapes near it are pushed aside, so one moving shape becomes sixteen.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 8; // mirror pairs around the lens
const SHAPES = 24; // shapes in one wedge, repeated 2 × FOLD times
const PUSH = 0.38; // how far the pointer pushes shapes aside, in lens radii
const REACH = 0.5; // lens radii within which the push is felt
const DRIFT = 0.11; // amplitude of the ambient drift, as a share of the lens radius
const ALPHA = 0.8; // opacity of each shape; where they overlap the colours multiply
const EASE = 0.7; // seconds the shapes take to settle on a new pointer position
const COLORS = ['#1fb0d6', '#e0308a', '#f2c21a', '#e2552f', '#2a48c4'];
const PALETTE = { lens: '#f8f4eb', ink: '#17150f', pointer: '#d9481c' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const WEDGE = Math.PI / FOLD;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 9;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Each shape keeps a home in polar coordinates of the wedge and wanders around it.
const kind = new Uint8Array(SHAPES); // 0 disc, 1 ring, 2 triangle, 3 diamond, 4 bar
const color = new Uint8Array(SHAPES);
const size = new Float32Array(SHAPES);
const homeRho = new Float32Array(SHAPES);
const homeBeta = new Float32Array(SHAPES);
const speed = new Float32Array(SHAPES);
const phase = new Float32Array(SHAPES);
const spin = new Float32Array(SHAPES);
const spinSpeed = new Float32Array(SHAPES);
const shapeX = new Float32Array(SHAPES);
const shapeY = new Float32Array(SHAPES);
const turn = new Float32Array(SHAPES);
for (let index = 0; index < SHAPES; index++) {
  kind[index] = Math.floor(random() * 5);
  color[index] = Math.floor(random() * COLORS.length);
  size[index] = 0.045 + random() * 0.1;
  homeRho[index] = 0.1 + random() * 0.82;
  homeBeta[index] = 0.05 + random() * (WEDGE - 0.1);
  speed[index] = 0.25 + random() * 0.5;
  phase[index] = random() * TAU;
  spin[index] = random() * TAU;
  spinSpeed[index] = (random() - 0.5) * 0.8;
}

// The pointer, folded into the wedge and eased with gsap.quickTo.
const aim = { x: 0, y: 0 };
const aimX = gsap.quickTo(aim, 'x', { duration: EASE, ease: 'power3.out' });
const aimY = gsap.quickTo(aim, 'y', { duration: EASE, ease: 'power3.out' });
const real = { x: 0, y: 0 }; // where the pointer really is, for the reticle
let weight = 0;
let target = 0;

let width = 1;
let height = 1;
let unit = 1;
let centreX = 0;
let centreY = 0;
let radius = 100;

function fold(event) {
  const rect = canvas.getBoundingClientRect();
  const dx = event.clientX - rect.left - centreX;
  const dy = event.clientY - rect.top - centreY;
  let angle = Math.atan2(dy, dx);
  if (angle < 0) angle += TAU;
  const offset = angle % WEDGE;
  const rho = Math.min(1.1, Math.hypot(dx, dy) / radius);
  const beta = Math.min(offset, WEDGE - offset);
  real.x = dx;
  real.y = dy;
  aimX(Math.cos(beta) * rho);
  aimY(Math.sin(beta) * rho);
  target = 1;
}
hero.addEventListener('pointermove', fold);
hero.addEventListener('pointerleave', () => {
  target = 0;
});

gsap.from('.lead, .aside', { autoAlpha: 0, y: 18, duration: 0.9, stagger: 0.1, ease: 'power3.out' });

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, height / 720));
  const stacked = width < 860;
  radius = Math.min(height * (stacked ? 0.27 : 0.34), width * 0.3);
  centreX = width * 0.5;
  centreY = radius + (stacked ? 24 : 40) * unit;
}

function drawShape(index) {
  const x = shapeX[index] * radius;
  const y = shapeY[index] * radius;
  const s = size[index] * radius;
  const r = turn[index];
  const points = kind[index] === 2 ? 3 : kind[index] === 3 ? 8 : 4;
  ctx.globalAlpha = ALPHA;
  ctx.fillStyle = ctx.strokeStyle = COLORS[color[index]];
  ctx.lineWidth = s * 0.3;
  ctx.beginPath();
  if (kind[index] === 0) {
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  } else if (kind[index] === 1) {
    ctx.arc(x, y, s, 0, TAU);
    ctx.stroke();
  } else if (kind[index] < 4) {
    for (let point = 0; point < points; point++) {
      const reach = s * (point % 2 ? 0.62 : 1);
      const a = r + (point * TAU) / points;
      if (point === 0) ctx.moveTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
      else ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.roundRect(-s * 1.1, -s * 0.32, s * 2.2, s * 0.64, s * 0.32);
    ctx.restore();
    ctx.fill();
  }
}

function render(now, dt) {
  weight += (target - weight) * (1 - Math.exp(-dt * 6));
  for (let index = 0; index < SHAPES; index++) {
    const wave = now * speed[index] + phase[index];
    const rho = homeRho[index] + DRIFT * Math.sin(wave);
    const beta = homeBeta[index] + 0.05 * Math.sin(wave * 0.8 + 1.3);
    let x = Math.cos(beta) * rho;
    let y = Math.sin(beta) * rho;
    // Near the pointer, shapes are pushed directly away from it.
    if (weight > 0.001) {
      let awayX = x - aim.x;
      let awayY = y - aim.y;
      const distance = Math.hypot(awayX, awayY);
      if (distance < 0.03) {
        awayX = 1;
        awayY = 0;
      } else {
        awayX /= distance;
        awayY /= distance;
      }
      const shove = PUSH * weight * Math.exp(-((distance / REACH) ** 2));
      x += awayX * shove;
      y += awayY * shove;
    }
    shapeX[index] = x;
    shapeY[index] = y;
    turn[index] = spin[index] + spinSpeed[index] * now;
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // The lens: an opaque disc, clipped, so the stamps never spill outside the tube.
  ctx.save();
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius, 0, TAU);
  ctx.clip();
  ctx.fillStyle = PALETTE.lens;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'multiply';
  for (let copy = 0; copy < FOLD * 2; copy++) {
    ctx.setTransform(DPR, 0, 0, DPR, centreX * DPR, centreY * DPR);
    ctx.rotate(copy * WEDGE);
    if (copy & 1) ctx.scale(1, -1);
    for (let index = 0; index < SHAPES; index++) drawShape(index);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.restore();

  // Hub, rim and the reticle that follows the real pointer.
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 3.5 * unit, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius, 0, TAU);
  ctx.stroke();
  if (weight > 0.02) {
    ctx.globalAlpha = 0.12 * weight;
    ctx.fillStyle = PALETTE.pointer;
    ctx.beginPath();
    ctx.arc(centreX + real.x, centreY + real.y, 34 * unit, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.9 * weight;
    ctx.lineWidth = 1.5 * unit;
    ctx.strokeStyle = PALETTE.pointer;
    ctx.beginPath();
    ctx.arc(centreX + real.x, centreY + real.y, 16 * unit, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centreX + real.x, centreY + real.y, 3 * unit, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();

let last = 0;
function frame(now) {
  render(now / 1000, Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
