/**
 * Pinned trim dial.
 *
 * The stage is pinned with position: sticky inside a 400vh track. Scroll progress rotates the
 * tick disc a full turn counter-clockwise against a fixed needle at twelve o'clock, so exactly
 * the right number of ticks click past; the tick crossing the needle lights up, and the hub,
 * the side readouts and the progress arc all track the same value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TICKS = 40; // ticks around the disc
const TURNS = 1; // full rotations the dial makes across the section
const DB_SWING = 24; // dB mapped across the turn (−12 … +12)
const TICK_RADIUS = 176; // px from the dial centre to the tick ring
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const disc = document.querySelector('[data-disc]');
const arc = document.querySelector('[data-arc]');
const valueEls = [document.querySelector('[data-value]'), document.querySelector('[data-hub]')];
const dbEls = [document.querySelector('[data-db]'), document.querySelector('[data-db2]')];
const tickEl = document.querySelector('[data-tick]');

const ticks = [];
for (let i = 0; i < TICKS; i++) {
  const tick = document.createElement('span');
  tick.className = 'tick' + (i % 10 === 0 ? ' major' : '');
  tick.style.transform = `translate(-50%, -50%) rotate(${(i * 360) / TICKS}deg) translateY(${-TICK_RADIUS}px)`;
  disc.appendChild(tick);
  ticks.push(tick);
}

const C = 2 * Math.PI * 206;
arc.style.strokeDasharray = `${C}`;
arc.style.strokeDashoffset = `${C}`;

let hot = -1;
const render = (p) => {
  gsap.set(disc, { rotation: -360 * TURNS * p });
  const idx = Math.round(p * TICKS) % TICKS;
  if (idx !== hot) {
    if (hot >= 0) ticks[hot].classList.remove('hot');
    ticks[idx].classList.add('hot');
    hot = idx;
  }
  const value = Math.round(p * 100);
  const db = p * DB_SWING - DB_SWING / 2;
  const dbText = `${db < 0 ? '−' : '+'}${Math.abs(db).toFixed(1)} dB`;
  valueEls.forEach((el) => {
    el.textContent = String(value).padStart(3, '0');
  });
  dbEls.forEach((el) => {
    el.textContent = dbText;
  });
  tickEl.textContent = `${String(idx).padStart(2, '0')}/${String(TICKS).padStart(2, '0')}`;
  arc.style.strokeDashoffset = `${C * (1 - p)}`;
};
render(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => render(self.progress),
});
