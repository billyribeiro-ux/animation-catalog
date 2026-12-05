/**
 * Conic clock wipe. The cover layer is a conic-gradient whose transparent wedge grows from
 * twelve o'clock, clockwise, revealing the headline inside the sector; a hand rides the
 * leading edge. After the sweep a slim brass second hand keeps circling so the page never
 * goes still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.2; // seconds for the wedge to travel the full circle
const EASE = 'power1.in'; // accelerating hand: most of the arc lands inside the first two seconds
const RING_VMIN = 34; // radius of the tick ring, in vmin
const CENTER = { x: 50, y: 46 }; // wedge and ring pivot, in percent of the viewport
const SECOND_PERIOD = 9; // seconds per revolution of the decorative second hand
const PAPER = '#f3eee3';
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('[data-cover]');
const hand = document.querySelector('[data-hand]');
const ring = document.querySelector('[data-ring]');
const second = document.querySelector('[data-second]');

let radius = 0;

function buildRing() {
  const size = radius * 2;
  const parts = [];
  for (let i = 0; i < 60; i++) {
    const a = ((i * 6 - 90) * Math.PI) / 180;
    const major = i % 5 === 0;
    const r1 = radius * (major ? 0.855 : 0.925);
    const r2 = radius * 0.985;
    const c = Math.cos(a);
    const s = Math.sin(a);
    parts.push(
      `<line x1="${(radius + c * r1).toFixed(1)}" y1="${(radius + s * r1).toFixed(1)}" x2="${(radius + c * r2).toFixed(1)}" y2="${(radius + s * r2).toFixed(1)}" stroke="#23293a" stroke-opacity="${major ? 0.55 : 0.26}" stroke-width="${major ? 1.6 : 1}"/>`
    );
  }
  const numeral = (text, x, y) =>
    `<text x="${x}" y="${y}" fill="#8a8375" font-size="${(radius * 0.1).toFixed(1)}" font-family="Lora Var, Georgia, serif" text-anchor="middle" dominant-baseline="middle">${text}</text>`;
  parts.push(numeral('XII', radius, radius * 0.7));
  parts.push(numeral('III', radius * 1.3, radius));
  parts.push(numeral('VI', radius, radius * 1.3));
  parts.push(numeral('IX', radius * 0.7, radius));
  ring.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
}

function layout() {
  radius = (Math.min(window.innerWidth, window.innerHeight) * RING_VMIN) / 100;
  document.documentElement.style.setProperty('--r', `${radius}px`);
  document.documentElement.style.setProperty('--ring-period', `${SECOND_PERIOD}s`);
  second.style.animationDuration = `${SECOND_PERIOD}s`;
  buildRing();
}

const state = { a: REDUCED ? 360 : 0 };

function apply() {
  const a = state.a;
  cover.style.background = `conic-gradient(from 0deg at ${CENTER.x}% ${CENTER.y}%, rgba(0,0,0,0) 0deg, rgba(0,0,0,0) ${a}deg, ${PAPER} ${a}deg, ${PAPER} 360deg)`;
  hand.style.transform = `rotate(${a}deg)`;
}

layout();
apply();

const tween = gsap.to(state, {
  a: 360,
  duration: SWEEP,
  ease: EASE,
  onUpdate: apply,
  onComplete() {
    gsap.to(hand, { autoAlpha: 0, duration: 0.7, ease: 'power2.out' });
  },
});

if (REDUCED) {
  tween.progress(1).kill();
  gsap.set(hand, { autoAlpha: 0 });
}

window.addEventListener('resize', layout);
