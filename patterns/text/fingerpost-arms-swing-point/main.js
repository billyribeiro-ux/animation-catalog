/**
 * Fingerpost arms. The post waits with its four painted arms splayed every way; picking a
 * route swings each plank home on its pivot with a clunking stagger, the chosen arm takes a
 * fresh coat, and a THIS WAY tag drops on the pole. Re-click to point another way.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWING = 0.9;         // seconds for one arm to swing home
const STAGGER = 0.18;      // seconds between arms starting
const EASE = 'back.out(1.6)'; // the clunk: swing past flat, settle
const TAG_DROP = 0.78;     // seconds after the click before the THIS WAY tag drops
const SPLAYS = [-14, 13, 18, -17]; // resting splay per arm, deg
const ROUTES = ['The Harbour', 'Fell Gate', 'Mill Bridge'];
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const scene = document.querySelector('[data-scene]');
const arms = [...document.querySelectorAll('[data-arm]')];
const chips = [...document.querySelectorAll('.route')];
const status = document.querySelector('[data-status]');
const tag = document.querySelector('[data-tag]');
const tagRoute = document.querySelector('[data-tag-route]');

// The arms start splayed; each rotates around the bolt where it meets the pole.
arms.forEach((arm, i) => gsap.set(arm, { rotation: SPLAYS[i], transformOrigin: '0px 0px' }));

function choose(i) {
  arms.forEach((arm, k) => {
    gsap.to(arm, { rotation: 0, duration: SWING, delay: k * STAGGER, ease: EASE, overwrite: true });
    arm.classList.toggle('chosen', k === i);
    arm.classList.toggle('dim', k !== i);
  });
  chips.forEach((c, k) => c.classList.toggle('active', k === i));
  status.innerHTML = `Set for — <b>${ROUTES[i]}</b>`;
  tagRoute.textContent = ROUTES[i].toLowerCase();
  tag.classList.add('on');
  gsap.fromTo(
    tag,
    { y: -46, rotation: -6, opacity: 0 },
    { y: 0, rotation: 0, opacity: 1, duration: 0.45, delay: TAG_DROP, ease: 'back.out(1.5)', overwrite: true }
  );
}

chips.forEach((chip, i) => chip.addEventListener('click', () => choose(i)));

function fit() {
  const u = Math.max(0.28, Math.min(1.4, Math.min(window.innerWidth / 1280, window.innerHeight / 720)));
  scene.style.setProperty('--u', u.toFixed(3));
}
window.addEventListener('resize', fit);
fit();
