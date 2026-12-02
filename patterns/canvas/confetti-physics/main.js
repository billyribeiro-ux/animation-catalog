/**
 * Confetti physics. A button fires a fan of paper pieces on a 2D canvas. Each piece carries a
 * velocity, a spin and a flip phase. Gravity accelerates it, air drag limits its speed and
 * catches it more when it falls flat, a sway force makes it flutter down, and the flip turns it
 * over so its paler back shows. Pieces bounce and slide on the floor of the hero, settle flat,
 * and fade a few seconds later.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PER_BURST = 520; // pieces in one burst
const MAX_PIECES = 2600; // pieces kept alive across bursts
const SPEED = [900, 1900]; // px/s at 720 tall: slowest and fastest piece leaving the burst
const SPREAD = 2.0; // radians of the fan, from its left edge to its right edge
const SIZE = [11, 16]; // px at 720 tall: smallest and largest piece
const GRAVITY = 950; // px/s² at 720 tall
const DRAG = 3.2; // air drag, per second; with gravity it sets the falling speed
const FLUTTER = 900; // px/s²: sideways lift while a piece falls
const SWAY = [3, 8]; // rad/s: how fast each piece sways while falling
const SPIN = [-16, 16]; // rad/s: how fast a piece tumbles leaving the burst
const SPIN_DRAG = 1.3; // how fast the tumble slows, per second
const FLIP = [-22, 22]; // rad/s: how fast a piece turns over
const RESTITUTION = 0.38; // share of its speed a piece keeps after bouncing on the floor
const LIFETIME = [6, 9]; // seconds before a piece starts to fade: shortest and longest
const FADE = 0.7; // seconds a piece takes to fade
const PAPERS = ['#ff5a3c', '#ffc233', '#1fb5a3', '#2f5cff', '#ff8fb1', '#8a5cf6', '#fffdf7'];
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const button = document.querySelector('[data-pop]');
const title = document.querySelector('[data-title]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-air]');
const ctx = canvas.getContext('2d');

// The back of each paper is a duller shade of its front.
const BACKS = PAPERS.map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  const dim = (shift) => Math.round(((n >> shift) & 255) * 0.74);
  return `rgb(${dim(16)}, ${dim(8)}, ${dim(0)})`;
});

const x = new Float32Array(MAX_PIECES);
const y = new Float32Array(MAX_PIECES);
const vx = new Float32Array(MAX_PIECES);
const vy = new Float32Array(MAX_PIECES);
const angle = new Float32Array(MAX_PIECES);
const spin = new Float32Array(MAX_PIECES);
const flip = new Float32Array(MAX_PIECES);
const turn = new Float32Array(MAX_PIECES);
const sway = new Float32Array(MAX_PIECES);
const phase = new Float32Array(MAX_PIECES);
const size = new Float32Array(MAX_PIECES);
const life = new Float32Array(MAX_PIECES);
const age = new Float32Array(MAX_PIECES);
const rest = new Uint8Array(MAX_PIECES);
const shape = new Uint8Array(MAX_PIECES);
const paper = new Uint8Array(MAX_PIECES);
const live = new Uint8Array(MAX_PIECES);

let W = 1;
let H = 1;
let dpr = 1;
let unit = 1;
let cursor = 0;
let time = 0;
let shownAir = -1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  unit = H / 720;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function burst(originX, originY) {
  let made = 0;
  for (let scanned = 0; scanned < MAX_PIECES && made < PER_BURST; scanned++) {
    const at = cursor;
    cursor = (cursor + 1) % MAX_PIECES;
    if (live[at]) continue;
    const heading = -Math.PI / 2 + (Math.random() - 0.5) * SPREAD;
    const speed = unit * (SPEED[0] + (SPEED[1] - SPEED[0]) * Math.random() ** 0.9);
    x[at] = originX;
    y[at] = originY;
    vx[at] = Math.cos(heading) * speed;
    vy[at] = Math.sin(heading) * speed;
    angle[at] = Math.random() * TAU;
    spin[at] = SPIN[0] + Math.random() * (SPIN[1] - SPIN[0]);
    flip[at] = Math.random() * TAU;
    turn[at] = FLIP[0] + Math.random() * (FLIP[1] - FLIP[0]);
    sway[at] = SWAY[0] + Math.random() * (SWAY[1] - SWAY[0]);
    phase[at] = Math.random() * TAU;
    size[at] = SIZE[0] + Math.random() * (SIZE[1] - SIZE[0]);
    shape[at] = (Math.random() * 4) | 0;
    paper[at] = (Math.random() * PAPERS.length) | 0;
    life[at] = LIFETIME[0] + Math.random() * (LIFETIME[1] - LIFETIME[0]);
    age[at] = 0;
    rest[at] = 0;
    live[at] = 1;
    made++;
  }
}

function step(dt) {
  const floor = H - 4;
  let air = 0;
  for (let at = 0; at < MAX_PIECES; at++) {
    if (!live[at]) continue;
    age[at] += dt;
    if (age[at] > life[at] + FADE) {
      live[at] = 0;
      continue;
    }
    const face = Math.cos(flip[at]);
    vy[at] += GRAVITY * unit * dt;
    // A piece falling flat catches more air than one falling edge-on.
    const drag = Math.exp(-DRAG * (0.55 + 0.45 * Math.abs(face)) * dt);
    vx[at] *= drag;
    vy[at] *= drag;
    if (vy[at] > 0) {
      const falling = Math.min(1, vy[at] / (300 * unit));
      vx[at] += Math.sin(time * sway[at] + phase[at]) * FLUTTER * unit * falling * dt;
    }
    x[at] += vx[at] * dt;
    y[at] += vy[at] * dt;
    angle[at] += spin[at] * dt;
    spin[at] *= Math.exp(-SPIN_DRAG * dt);
    flip[at] += turn[at] * dt;
    if (y[at] < floor) {
      air++;
    } else if (vy[at] > 90 * unit) {
      // Bounce, losing a share of the speed and most of the tumble.
      y[at] = floor;
      vy[at] = -vy[at] * RESTITUTION;
      vx[at] *= 0.7;
      spin[at] *= 0.6;
      turn[at] *= 0.6;
      air++;
    } else {
      // On the ground: slide to a stop and flop flat.
      y[at] = floor;
      rest[at] = 1;
      vy[at] = 0;
      vx[at] *= Math.exp(-9 * dt);
      spin[at] *= Math.exp(-12 * dt);
      turn[at] *= Math.exp(-14 * dt);
      x[at] += vx[at] * dt;
      const flat = Math.round(flip[at] / Math.PI) * Math.PI;
      flip[at] += (flat - flip[at]) * Math.min(1, dt * 12);
    }
  }
  if (air !== shownAir) {
    shownAir = air;
    readout.textContent = String(air);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (let at = 0; at < MAX_PIECES; at++) {
    if (!live[at]) continue;
    const left = age[at] - life[at];
    ctx.globalAlpha = left > 0 ? 1 - left / FADE : 1;
    const s = size[at] * unit;
    const face = Math.cos(flip[at]);
    const cos = Math.cos(angle[at]);
    const sin = Math.sin(angle[at]);
    ctx.setTransform(dpr * cos, dpr * sin, -dpr * sin, dpr * cos, dpr * x[at], dpr * y[at]);
    ctx.fillStyle = face >= 0 ? PAPERS[paper[at]] : BACKS[paper[at]];
    if (shape[at] === 0) ctx.fillRect(-s * 0.9, -s * 0.32 * face, s * 1.8, s * 0.64 * face);
    else if (shape[at] === 1) ctx.fillRect(-s * 1.1, -s * 0.16 * face, s * 2.2, s * 0.32 * face);
    else if (shape[at] === 2) ctx.fillRect(-s * 0.38, -s * 0.38 * face, s * 0.76, s * 0.76 * face);
    else {
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.42, s * 0.42 * Math.abs(face) + 0.4, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

button.addEventListener('click', () => {
  const box = button.getBoundingClientRect();
  const origin = hero.getBoundingClientRect();
  burst(box.left - origin.left + box.width / 2, box.top - origin.top + box.height / 2);
  gsap.fromTo(button, { scale: 0.92 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)', overwrite: true });
  gsap.fromTo(title, { y: -10 }, { y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' });
});

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);

gsap.from('.poster > *', { autoAlpha: 0, y: 20, duration: 0.9, stagger: 0.08, ease: 'power3.out' });
gsap.from('.topbar, .meta', { autoAlpha: 0, duration: 1.1, ease: 'power2.out' });
