/**
 * Altimeter scroll tape.
 *
 * The page's scroll position is an altitude. A tape of hundred-foot ticks and
 * five-hundred-foot labels is laid out once in absolute pixels and translated
 * under a fixed pointer, so higher page progress literally reads as higher
 * altitude on the drum. A digital feet readout sits on the pointer line and a
 * vertical-speed block decays toward zero whenever the page is still, the way a
 * real variometer goes quiet in smooth air.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FT = 12000;   // altitude reached at the bottom of the page
const PX_PER_FT = 0.35; // tape pixels per foot; sets tick density in the window
const STEP = 100;       // feet between minor ticks
const MAJOR = 500;      // feet between labelled ticks
const TAPE_FROM = -600; // lowest tick laid out, so 0 ft can sit mid-window
const TAPE_TO = 12600;  // highest tick laid out
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('[data-window]');
const tape = document.querySelector('[data-tape]');
const digits = document.querySelector('[data-digits]');
const vsReadout = document.querySelector('[data-vs]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const rows = [];
for (let ft = TAPE_FROM; ft <= TAPE_TO; ft += STEP) {
  const row = document.createElement('div');
  row.className = ft % MAJOR === 0 && ft >= 0 ? 'row major' : 'row';
  const tick = document.createElement('span');
  tick.className = 'tick';
  row.appendChild(tick);
  if (ft % MAJOR === 0 && ft >= 0) {
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = ft === 0 ? '0' : String(ft).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    row.appendChild(num);
  }
  tape.appendChild(row);
  rows.push(row);
}

let center = 0;
function layout() {
  center = windowEl.clientHeight / 2;
  rows.forEach((row, index) => {
    row.style.top = `${center - (TAPE_FROM + index * STEP) * PX_PER_FT}px`;
  });
}
layout();
window.addEventListener('resize', layout);

const feet = (value) => {
  const rounded = Math.min(99990, Math.max(0, Math.round(value / 10) * 10));
  const padded = String(rounded).padStart(5, '0');
  return `${padded.slice(0, 2)} ${padded.slice(2)}`;
};

const state = { alt: 0 };

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.alt = self.progress * MAX_FT;
    readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    gsap.set(fill, { scaleX: self.progress });
  },
});

// The tape and digits follow the scrubbed altitude every frame; the climb-rate
// readout smooths the same motion and decays to zero when the page rests.
let lastAlt = 0;
let lastNow = performance.now();
let shownVS = 0;
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const instant = (state.alt - lastAlt) / dt;
  lastAlt = state.alt;
  shownVS += (instant - shownVS) * Math.min(1, dt * 7);
  const rounded = Math.round(Math.abs(shownVS) / 10) * 10;
  vsReadout.textContent = `${shownVS < 0 ? '\u2212' : '+'}${String(rounded).padStart(4, '0')} FPM`;
  tape.style.transform = `translate3d(0, ${(state.alt * PX_PER_FT).toFixed(2)}px, 0)`;
  digits.textContent = feet(state.alt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
