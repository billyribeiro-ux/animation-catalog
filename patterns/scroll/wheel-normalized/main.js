/**
 * Wheel-normalized scrolling. ScrollTrigger.normalizeScroll takes care of touch: consistent
 * momentum, no jumps when the address bar resizes, pins that hold on mobile. The wheel is
 * handled here instead, so it can be shaped: an Observer with a wheelSpeed gain consumes each
 * notch, adds it to a target, and a single tween eases the real scroll position to that target.
 * Keyboard, scroll bar and programmatic scrolling stay native.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Observer } from 'gsap/Observer';

gsap.registerPlugin(ScrollTrigger, Observer);

// --- Tunables ---------------------------------------------------------------------------------
const WHEEL_GAIN = 1.6; // multiplier applied to every wheel notch
const EASE = 'power3.out'; // curve each glide follows
const DURATION = 1.1; // seconds the scroll takes to settle after the last notch
const NOTCH = 100; // px sent by the test button, per notch
const METER_MAX = 4000; // px/s that fills the speed meter
// ---------------------------------------------------------------------------------------------

const speedReadout = document.querySelector('[data-speed]');
const meter = document.querySelector('[data-meter]');
const rail = document.querySelector('[data-rail]');
document.querySelector('[data-gain]').textContent = `×${WHEEL_GAIN}`;
document.querySelector('[data-glide]').textContent = `${EASE} · ${DURATION} s`;

// Touch only: the wheel is owned by the Observer below so that it can be eased.
ScrollTrigger.normalizeScroll({ type: 'touch' });

const pos = { y: 0, target: 0 };
let glide = null;
const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

function glideTo(px) {
  // If nothing is moving, start from where the page really is (keyboard, scroll bar, anchor).
  if (!glide || !glide.isActive()) pos.y = pos.target = window.scrollY;
  pos.target = gsap.utils.clamp(0, maxScroll(), pos.target + px);
  glide = gsap.to(pos, {
    y: pos.target,
    duration: DURATION,
    ease: EASE,
    overwrite: true,
    onUpdate: () => window.scrollTo(0, pos.y),
  });
}

Observer.create({
  target: window,
  type: 'wheel',
  wheelSpeed: WHEEL_GAIN,
  preventDefault: true,
  // The Observer also reports scroll events through onChange; only wheel notches are input.
  ignoreCheck: (event) => event.type !== 'wheel',
  onChange: (self) => glideTo(self.deltaY),
});

// Keys keep their native scrolling, so a glide in flight steps aside for them.
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
    glide && glide.kill();
    glide = null;
  }
});

// The button feeds the same path as the wheel, for readers without a mouse wheel.
document.querySelector('[data-notch]').addEventListener('click', () => {
  [0, 0.12, 0.24].forEach((delay) => gsap.delayedCall(delay, () => glideTo(NOTCH * WHEEL_GAIN)));
});

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: (self) => gsap.set(rail, { scaleX: self.progress }),
});

// Telemetry: smoothed scroll velocity from the real scroll position, whatever drove it.
let lastY = window.scrollY;
let lastTime = 0;
let velocity = 0;
let shown = -1;
gsap.ticker.add((time) => {
  const dt = time - lastTime;
  if (dt > 0) {
    const y = window.scrollY;
    velocity += ((y - lastY) / dt - velocity) * 0.25;
    lastY = y;
    lastTime = time;
  }
  const amount = Math.abs(velocity) < 5 ? 0 : Math.abs(velocity);
  if (amount === 0) velocity = 0;
  gsap.set(meter, { scaleX: Math.min(1, amount / METER_MAX) });
  const value = Math.round(amount / 10) * 10;
  if (value !== shown) {
    shown = value;
    speedReadout.textContent = value.toLocaleString('en-US');
  }
});
