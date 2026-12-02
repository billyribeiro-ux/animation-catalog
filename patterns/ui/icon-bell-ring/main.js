/**
 * Bell ring icon: clicking launches a damped pendulum oscillation pivoted at the bell crown,
 * a phase-lagged clapper that strikes the rim, and two staggered bursts of acoustic waves.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const PEAK_ANGLE = 25; // degrees of the first swing
const SWING_STEP = 0.28; // seconds per half-oscillation
const CLAPPER_LAG = 0.08; // seconds the clapper trails behind the bell shell
const CLAPPER_SWING = 11; // px horizontal sweep of the clapper
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-bell-btn]');
const assembly = document.querySelector('[data-bell-assembly]');
const bodyPath = document.querySelector('[data-bell-body]');
const clapper = document.querySelector('[data-clapper]');
const halo = document.querySelector('[data-halo]');
const innerWaves = [...document.querySelectorAll('[data-wave-inner]')];
const outerWaves = [...document.querySelectorAll('[data-wave-outer]')];
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');
const latestEl = document.querySelector('[data-latest]');
const timeEl = document.querySelector('[data-time]');

gsap.set(assembly, { svgOrigin: '56 18' });
gsap.set(clapper, { svgOrigin: '56 58' });
gsap.set([...innerWaves, ...outerWaves], { drawSVG: '50% 50%', opacity: 0 });

let unread = 2;
let ringTl = null;

function ringBell() {
  if (ringTl) ringTl.kill();
  unread += 1;

  const tl = gsap.timeline();
  ringTl = tl;

  const angles = [PEAK_ANGLE, -PEAK_ANGLE * 0.82, PEAK_ANGLE * 0.62, -PEAK_ANGLE * 0.42, PEAK_ANGLE * 0.22, -PEAK_ANGLE * 0.1, 0];

  // Warm bell glow and stroke tint during the ring.
  tl.to(halo, { opacity: 1, scale: 1.12, svgOrigin: '56 56', duration: 0.4, ease: 'power2.out' }, 0)
    .to(bodyPath, { stroke: '#f4b740', fill: '#2c2414', duration: 0.35 }, 0)
    .to(halo, { opacity: 0.25, scale: 1, duration: 0.9, ease: 'power2.out' }, 1.05)
    .to(bodyPath, { stroke: '#f2f4f8', fill: '#1f2636', duration: 0.6 }, 1.4);

  // Damped pendulum swings of the bell body + lagging clapper.
  let t = 0;
  angles.forEach((angle, idx) => {
    const dur = idx === 0 ? SWING_STEP * 0.85 : SWING_STEP;
    const ease = idx === angles.length - 1 ? 'power2.out' : 'sine.inOut';
    tl.to(assembly, { rotation: angle, duration: dur, ease }, t);
    const clapperX = (angle / PEAK_ANGLE) * CLAPPER_SWING;
    tl.to(clapper, { x: clapperX, rotation: angle * 0.6, duration: dur, ease }, t + CLAPPER_LAG);
    t += dur;
  });

  // Two staggered acoustic wave bursts so both mid-flight and late frames show clear radiation.
  [0.18, 0.82].forEach((burstAt) => {
    tl.fromTo(
      innerWaves,
      { drawSVG: '50% 50%', opacity: 0, scale: 0.92, svgOrigin: '56 55' },
      { drawSVG: '0% 100%', opacity: 1, scale: 1.04, duration: 0.42, ease: 'power2.out' },
      burstAt
    )
      .to(innerWaves, { opacity: 0, scale: 1.12, duration: 0.45, ease: 'power2.in' }, burstAt + 0.42)
      .fromTo(
        outerWaves,
        { drawSVG: '50% 50%', opacity: 0, scale: 0.94, svgOrigin: '56 55' },
        { drawSVG: '0% 100%', opacity: 0.85, scale: 1.06, duration: 0.48, ease: 'power2.out' },
        burstAt + 0.16
      )
      .to(outerWaves, { opacity: 0, scale: 1.15, duration: 0.5, ease: 'power2.in' }, burstAt + 0.64);
  });

  // Badge pop and alert row highlight.
  tl.to(countEl, { scale: 1.35, duration: 0.25, ease: 'back.out(3)' }, 0.35)
    .call(
      () => {
        countEl.textContent = String(unread);
        statusEl.textContent = `Ringing · ${unread} unread`;
        latestEl.classList.add('is-live');
        timeEl.textContent = 'dispatched';
      },
      null,
      0.4
    )
    .to(countEl, { scale: 1, duration: 0.45, ease: 'elastic.out(1, 0.5)' }, 0.6)
    .call(
      () => {
        statusEl.textContent = `Active · ${unread} unread`;
      },
      null,
      1.65
    );
}

btn.addEventListener('click', ringBell);
