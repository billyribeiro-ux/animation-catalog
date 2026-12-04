/**
 * Padlock toggle. One paused timeline plays forward to open the lock — the shackle
 * lifts clear of the body, swings open around the base of its right leg with a small
 * mechanical settle, the status dot turns green and a two-line status stack rolls from
 * "Locked" to a live session countdown. Clicking again reverses the same timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = -22; // px the shackle rises before it swings
const SWING = 38; // degrees the shackle rotates around its right leg
const PIVOT = '94 74'; // svgOrigin: base of the shackle's right leg
const SESSION = 600; // seconds shown on the unlocked-session countdown
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-lock]');
const shackle = document.querySelector('[data-shackle]');
const body = document.querySelector('[data-body]');
const halo = document.querySelector('[data-halo]');
const dot = document.querySelector('[data-dot]');
const roll = document.querySelector('[data-roll]');
const timerEl = document.querySelector('[data-timer]');

gsap.set(halo, { opacity: 0, scale: 0.94 });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.to(shackle, { y: LIFT, duration: 0.5, ease: 'power3.out' }, 0)
  .to(body, { y: 4, duration: 0.16, ease: 'power2.out' }, 0.46)
  .to(body, { y: 0, duration: 0.34, ease: 'power1.out' }, 0.66)
  .to(shackle, { rotation: SWING, svgOrigin: PIVOT, duration: 0.72, ease: 'back.out(1.5)' }, 0.48)
  .to(shackle, { rotation: SWING - 5, duration: 0.5, ease: 'power2.inOut' }, 1.26)
  .to(dot, { backgroundColor: '#3ddc97', boxShadow: '0 0 0 4px rgba(61, 220, 151, 0.16)', duration: 0.4 }, 0.95)
  .to(roll, { yPercent: -50, duration: 0.75, ease: 'power4.inOut' }, 1.05)
  .to(halo, { opacity: 0.6, scale: 1, duration: 0.6, ease: 'power2.out' }, 0.9);

let open = false;
let timer = null;
let secondsLeft = SESSION;

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

btn.addEventListener('click', () => {
  open = !open;
  btn.setAttribute('aria-pressed', String(open));
  if (open) {
    secondsLeft = SESSION;
    timerEl.textContent = fmt(secondsLeft);
    tl.play();
    clearInterval(timer);
    timer = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      timerEl.textContent = fmt(secondsLeft);
    }, 1000);
  } else {
    clearInterval(timer);
    tl.reverse();
  }
});
