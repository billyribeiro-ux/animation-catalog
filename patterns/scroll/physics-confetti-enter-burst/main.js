/**
 * Physics confetti. Each chapter headline owns a ScrollTrigger that fires once per
 * entry: a Physics2D burst spawns pieces at the headline with an upward velocity
 * spread, gravity pulls them down and friction drags the tumbling sideways drift
 * until each piece hits the viewport floor, where it lands and stays for good.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PIECES = 34; // pieces per burst
const VELOCITY = [340, 770]; // min/max launch speed, px per second
const SPREAD = [-160, -20]; // launch angle range, degrees (up and out)
const GRAVITY = 1150; // px per second^2
const FRICTION = 0.03; // air drag on the tumbling drift
const FLOOR_GAP = 36; // px of floor above the viewport bottom
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';

gsap.registerPlugin(ScrollTrigger, Physics2DPlugin);

const layer = document.querySelector('[data-confetti]');
const heads = [...document.querySelectorAll('[data-head]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PALETTE = ['#d24d21', '#27406e', '#dda032', '#3e7d6b', '#7d4a6b', '#b03a2e'];

const rnd = (a, b) => a + Math.random() * (b - a);

function land(el, flight, spin, originY, floorY) {
  if (el.dataset.landed) return;
  el.dataset.landed = '1';
  flight.kill();
  spin.kill();
  gsap.set(el, { y: floorY - originY - rnd(0, 10) });
  el.style.zIndex = String(Math.floor(rnd(1, 60)));
}

function burst(el) {
  if (reduced) return;
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width * (0.3 + Math.random() * 0.4);
  const cy = rect.top + rect.height * 0.42;
  const floorY = window.innerHeight - FLOOR_GAP;
  for (let i = 0; i < PIECES; i++) {
    const piece = document.createElement('span');
    const w = rnd(7, 13);
    const h = rnd(5, 9);
    piece.style.width = `${w.toFixed(1)}px`;
    piece.style.height = `${h.toFixed(1)}px`;
    piece.style.background = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    piece.style.borderRadius = Math.random() < 0.28 ? '50%' : '1px';
    layer.appendChild(piece);
    gsap.set(piece, { x: cx, y: cy, rotation: rnd(0, 360) });
    const flight = gsap.to(piece, {
      duration: 2.4,
      ease: 'none',
      physics2D: {
        velocity: rnd(VELOCITY[0], VELOCITY[1]),
        angle: rnd(SPREAD[0], SPREAD[1]),
        gravity: GRAVITY,
        friction: FRICTION,
      },
      onUpdate() {
        if (cy + gsap.getProperty(piece, 'y') >= floorY - h / 2) {
          land(piece, flight, spin, cy, floorY);
        }
      },
    });
    const spin = gsap.to(piece, {
      rotation: (Math.random() < 0.5 ? -1 : 1) * rnd(300, 820),
      duration: rnd(1.3, 2.2),
      ease: 'power1.out',
    });
  }
}

heads.forEach((head) => {
  gsap.from(head, {
    y: 30,
    autoAlpha: 0,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: head, start: 'top 78%', once: true },
  });
  ScrollTrigger.create({
    trigger: head,
    start: 'top 70%',
    once: true,
    onEnter: () => burst(head),
  });
});
