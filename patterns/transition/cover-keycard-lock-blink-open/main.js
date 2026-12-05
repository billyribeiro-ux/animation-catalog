/**
 * Keycard door transition. Presenting the card slides it into the lock, the LED blinks red
 * then green with a pulse ring, the door swings open on its hinges, and the camera pushes
 * through the doorway — the suite preview inside scales up to become the next page.
 * Check-out inside the suite replays the arrival.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CARD_TIME = 0.42; // seconds for the card to slide into the lock
const SWING_ANGLE = -96; // degrees the door opens around its hinge
const SWING_TIME = 1.05; // seconds of the door swing
const ZOOM_TIME = 0.95; // seconds of the push through the doorway
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const lock = document.querySelector('[data-lock]');
const led = document.querySelector('[data-led]');
const ring = document.querySelector('[data-ring]');
const door = document.querySelector('[data-door]');
const frame = document.querySelector('[data-frame]');
const portal = document.querySelector('[data-portal]');
const lobbyCopy = document.querySelector('[data-copy]');
const hint = document.querySelector('[data-hint]');
const present = document.querySelector('[data-present]');
const checkout = document.querySelector('[data-checkout]');

let tl = null;

gsap.set(door, { transformOrigin: '0% 50%' });

function blink() {
  gsap.to(led, {
    keyframes: [
      { backgroundColor: '#e4574a', boxShadow: '0 0 12px 2px rgba(228, 87, 74, 0.8)', duration: 0.14 },
      { backgroundColor: '#1d2b26', boxShadow: '0 0 0 0 rgba(0, 0, 0, 0)', duration: 0.11 },
      { backgroundColor: '#43d17c', boxShadow: '0 0 14px 3px rgba(67, 209, 124, 0.9)', duration: 0.16 },
      { backgroundColor: '#1d2b26', boxShadow: '0 0 0 0 rgba(0, 0, 0, 0)', duration: 0.12 },
      { backgroundColor: '#43d17c', boxShadow: '0 0 18px 4px rgba(67, 209, 124, 1)', duration: 0.34 },
    ],
  });
  gsap.fromTo(ring, { scale: 0.6, opacity: 0.9 }, { scale: 3.1, opacity: 0, duration: 0.7, ease: 'power1.out' });
}

function zoom() {
  const r = portal.getBoundingClientRect();
  const s = Math.max(window.innerWidth / r.width, window.innerHeight / r.height) * 1.02;
  const dx = window.innerWidth / 2 - (r.x + r.width / 2);
  const dy = window.innerHeight / 2 - (r.y + r.height / 2);
  gsap.to(portal, { x: dx, y: dy, scale: s, duration: ZOOM_TIME, ease: 'power3.inOut' });
}

function reset() {
  if (tl) tl.kill();
  gsap.set(door, { rotationY: 0, autoAlpha: 1 });
  gsap.set(portal, { x: 0, y: 0, scale: 1 });
  gsap.set(card, { x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 1 });
  gsap.set(led, { backgroundColor: '#1d2b26', boxShadow: '0 0 0 0 rgba(0, 0, 0, 0)' });
  gsap.set(ring, { scale: 0.6, opacity: 0 });
  gsap.set(frame, { autoAlpha: 1 });
  gsap.set([lobbyCopy, hint], { autoAlpha: 1 });
}

function play() {
  reset();
  const c = card.getBoundingClientRect();
  const l = lock.getBoundingClientRect();
  const dx = l.x + l.width / 2 - (c.x + c.width / 2);
  const dy = l.y + l.height / 2 - (c.y + c.height / 2);
  tl = gsap.timeline();
  tl.to(card, { x: dx, y: dy, rotation: -4, scale: 0.97, duration: CARD_TIME, ease: 'power2.in' }, 0)
    .to(card, { x: dx + 5, duration: 0.09, ease: 'power1.in' }, CARD_TIME)
    .add(blink, 0.54)
    .to(door, { rotationY: SWING_ANGLE, duration: SWING_TIME, ease: 'power2.inOut' }, 1.34)
    .to(door, { autoAlpha: 0, duration: 0.16, ease: 'power1.in' }, 2.04)
    .to(card, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, 1.98)
    .add(zoom, 1.74)
    .to([lobbyCopy, hint], { autoAlpha: 0, duration: 0.5, ease: 'power1.inOut' }, 1.74)
    .to(frame, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 1.98);
}

present.addEventListener('click', play);
checkout.addEventListener('click', play);
reset();
