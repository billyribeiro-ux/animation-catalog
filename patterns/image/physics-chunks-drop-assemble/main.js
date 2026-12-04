/**
 * Physics chunk assembly. The photograph is cut into a grid of cropped chunks. Each
 * chunk starts above and beside its slot, falls on a Physics2D tween (gravity pulls
 * it along its scatter angle), then bounces exactly once: a second physics tween with
 * the restitution velocity returns it to rest at precisely x=0, y=0 after
 * T = 2 * vB / G. Because the plugin evaluates projectile motion analytically, every
 * chunk lands pixel-exact in the intact photograph.
 */
import gsap from 'gsap';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(Physics2DPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10;
const ROWS = 6;
const GRAVITY = 1900; // px per second squared
const RESTITUTION = 0.24; // share of impact speed kept by the single bounce
const VELOCITY = [200, 320]; // launch speed range, px per second
const SCATTER_DEG = 14; // fall angle wanders this far either side of straight down
const FALL_TIME = [0.55, 0.85]; // seconds of falling per chunk
const STAGGER = 0.05; // seconds between columns
const ROW_STAGGER = 0.02; // extra seconds between rows
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const sheen = document.querySelector('[data-sheen]');
const status = document.querySelector('[data-status]');

const TOTAL = COLS * ROWS;
let assembled = 0;
let plateW = 1;
let plateH = 1;

function geometry(chunk, col, row) {
  const cw = plateW / COLS;
  const ch = plateH / ROWS;
  chunk.style.left = `${col * cw}px`;
  chunk.style.top = `${row * ch}px`;
  chunk.style.width = `${cw + 1}px`;
  chunk.style.height = `${ch + 1}px`;
  chunk.style.backgroundSize = `${plateW}px ${plateH}px`;
  chunk.style.backgroundPosition = `${-col * cw}px ${-row * ch}px`;
}

function build() {
  plateW = plate.clientWidth;
  plateH = plate.clientHeight;
  let seed = 9;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const chunk = document.createElement('div');
      chunk.className = 'chunk';
      geometry(chunk, col, row);
      plate.appendChild(chunk);

      const scatter = (random() * 2 - 1) * SCATTER_DEG;
      const angle = (90 + scatter) * (Math.PI / 180);
      const velocity = VELOCITY[0] + random() * (VELOCITY[1] - VELOCITY[0]);
      const vx = Math.cos(angle) * velocity;
      const vy = Math.sin(angle) * velocity;
      const fall = FALL_TIME[0] + random() * (FALL_TIME[1] - FALL_TIME[0]);

      // Start the chunk where the projectile must begin so it ends at its slot.
      const x0 = -vx * fall;
      const y0 = -(vy * fall + 0.5 * GRAVITY * fall * fall);
      const impact = vy + GRAVITY * fall; // downward speed at touchdown
      const bounceSpeed = RESTITUTION * impact;
      const bounceTime = (2 * bounceSpeed) / GRAVITY; // returns exactly to y = 0

      gsap.set(chunk, { x: x0, y: y0, rotation: (random() * 2 - 1) * 9 });

      const delay = col * STAGGER + row * ROW_STAGGER + random() * 0.08;
      const tl = gsap.timeline({ delay, onComplete: registerAssembled });
      tl.to(chunk, { duration: fall, ease: 'none', physics2D: { velocity, angle: 90 + scatter, gravity: GRAVITY } }, 0);
      tl.to(chunk, { rotation: 0, duration: fall, ease: 'power2.out' }, 0);
      tl.to(chunk, { duration: bounceTime, ease: 'none', physics2D: { velocity: bounceSpeed, angle: 270, gravity: GRAVITY } }, fall);
    }
  }
}

function registerAssembled() {
  assembled += 1;
  if (assembled < TOTAL) {
    status.textContent = `REASSEMBLING — ${assembled} / ${TOTAL}`;
    return;
  }
  status.textContent = `ASSEMBLED — PLATE III COMPLETE`;
  gsap.fromTo(
    sheen,
    { xPercent: -130 },
    { xPercent: 130, duration: 5.2, ease: 'power1.inOut', repeat: -1, repeatDelay: 1.8 },
  );
}

const image = new Image();
image.src = '/assets/abstract-07.jpg';
image.onload = build;

function layout() {
  // Chunks only need static geometry once they are at rest; reflow on resize.
  const chunks = plate.querySelectorAll('.chunk');
  if (!chunks.length) return;
  plateW = plate.clientWidth;
  plateH = plate.clientHeight;
  let index = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      geometry(chunks[index], col, row);
      index += 1;
    }
  }
}

window.addEventListener('resize', layout);
