/**
 * Orbiting satellite ring. Eight badges sit on a ring tilted by rotateX; the scroll scrubs
 * the ring's yaw, and each badge counter-rotates so it always faces the viewer while its
 * depth around the ring drives size (perspective), opacity and paint order. The emblem sits
 * at z = 0 inside the same preserve-3d context, so satellites pass in front of it and
 * behind it. The badge nearest the front is highlighted and named in the readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 45; // degrees between neighbouring badges (360 / badge count)
const RADIUS = 330; // orbit radius in px
const TILT0 = 66; // ring tilt at the top of the page
const TILT_SWING = 10; // extra degrees the ring untips across the scroll
const SWEEP = 400; // total degrees of orbit across the scroll range
const ORBIT0 = -24; // orbit yaw at the top of the page
const SCRUB = 1; // seconds the orbit lags behind the scroll
// ---------------------------------------------------------------------------------------------

const WORKS = [
  ['01', 'Meridian Loop', '#d9a441'],
  ['02', 'Field Notes', '#89b4d8'],
  ['03', 'Tidal Charts', '#d8734a'],
  ['04', 'Night Gardens', '#9fc98e'],
  ['05', 'Cabinet of Rains', '#c9a0d8'],
  ['06', 'Harbour Lights', '#e4c95d'],
  ['07', 'Stone Skips', '#7fd0c0'],
  ['08', 'Winter Anchors', '#d88ca0'],
];

const orbitEl = document.querySelector('[data-orbit]');
const emblem = document.querySelector('[data-emblem]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };

const badges = WORKS.map((work) => {
  const el = document.createElement('div');
  el.className = 'badge';
  el.innerHTML = `<p class="num">${work[0]}</p><p class="name">${work[1]}</p>`;
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.background = work[2];
  el.appendChild(bar);
  orbitEl.appendChild(el);
  return el;
});

function apply() {
  const p = state.p;
  const orbit = ORBIT0 + p * SWEEP;
  const tilt = TILT0 - TILT_SWING * p;
  orbitEl.style.transform = `translate(-50%, -50%) rotateX(${tilt}deg)`;
  emblem.style.transform = `translate(-50%, -50%) rotateX(${-tilt}deg)`;
  let front = 0;
  let best = 999;
  WORKS.forEach((work, i) => {
    const yaw = orbit + i * STEP;
    const el = badges[i];
    el.style.transform = `translate(-50%, -50%) rotateY(${yaw}deg) translateZ(${RADIUS}px) rotateY(${-yaw}deg) rotateX(${-tilt}deg)`;
    const n = ((yaw % 360) + 360) % 360;
    const facing = Math.cos((n * Math.PI) / 180);
    el.style.opacity = (0.4 + 0.6 * facing * facing).toFixed(3);
    el.style.borderColor = `rgba(233, 206, 140, ${(0.24 + 0.6 * facing * facing).toFixed(3)})`;
    const d = Math.min(n, 360 - n);
    if (d < best) {
      best = d;
      front = i;
    }
  });
  readout.textContent = `${WORKS[front][0]} · ${WORKS[front][1]}`;
  gsap.set(fill, { scaleX: p });
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        state.p = self.progress;
        apply();
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

apply();
