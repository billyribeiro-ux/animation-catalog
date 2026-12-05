/**
 * Idle screensaver takeover. The kiosk arms a timer on load; when no pointer, key or wheel
 * input arrives, a full-viewport overlay fades over the page and a DVD-style house mark
 * bounces around the dark, cycling its colour on every wall hit. Any input wakes the page
 * and re-arms the timer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 1000; // idle time before the screensaver claims the page
const FADE_IN = 0.75; // seconds the takeover fade takes
const FADE_OUT = 0.45; // seconds the wake fade takes
const SPEED = 300; // logo speed in px per second
const ANGLE = 0.62; // bounce angle in radians, a shallow diagonal like the classic
const PALETTE = ['#ffc247', '#ff5a1f', '#5eea7a', '#7aa7ff', '#e879f9', '#67e8f9'];
// ---------------------------------------------------------------------------------------------

const saver = document.querySelector('[data-saver]');
const logo = document.querySelector('[data-logo]');
const clock = document.querySelector('[data-clock]');

const state = { x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0 };
let active = false;
let colour = 0;
let last = 0;
let armTimer = 0;

const two = (n) => String(n).padStart(2, '0');
const tickClock = () => {
  const d = new Date();
  clock.textContent = `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};
tickClock();
setInterval(tickClock, 1000);

const measure = () => {
  state.w = saver.clientWidth;
  state.h = saver.clientHeight;
};

const takeover = () => {
  if (active) return;
  active = true;
  last = performance.now();
  measure();
  state.x = (state.w - logo.offsetWidth) / 2;
  state.y = (state.h - logo.offsetHeight) / 2;
  state.vx = Math.cos(ANGLE) * SPEED;
  state.vy = Math.sin(ANGLE) * SPEED;
  gsap.to(saver, { autoAlpha: 1, duration: FADE_IN, ease: 'power2.out' });
};

const wake = () => {
  clearTimeout(armTimer);
  armTimer = setTimeout(takeover, IDLE_MS);
  if (!active) return;
  active = false;
  gsap.to(saver, { autoAlpha: 0, duration: FADE_OUT, ease: 'power2.in' });
};

const frame = (now) => {
  requestAnimationFrame(frame);
  if (!active) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  const maxX = Math.max(0, state.w - logo.offsetWidth);
  const maxY = Math.max(0, state.h - logo.offsetHeight);
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  if (state.x <= 0 || state.x >= maxX) {
    state.vx *= -1;
    colour = (colour + 1) % PALETTE.length;
    logo.style.setProperty('--logo', PALETTE[colour]);
  }
  if (state.y <= 0 || state.y >= maxY) {
    state.vy *= -1;
    colour = (colour + 1) % PALETTE.length;
    logo.style.setProperty('--logo', PALETTE[colour]);
  }
  state.x = Math.max(0, Math.min(maxX, state.x));
  state.y = Math.max(0, Math.min(maxY, state.y));
  logo.style.transform = `translate(${state.x}px, ${state.y}px)`;
};
requestAnimationFrame(frame);

['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach((type) => {
  window.addEventListener(type, wake, { passive: true });
});
window.addEventListener('resize', () => {
  if (active) measure();
});
wake();
