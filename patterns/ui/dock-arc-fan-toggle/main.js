/**
 * Dock arc fan toggle.
 *
 * Tapping the center orb fans the navigation icons out along an arc that curves over the
 * dock (each icon flies to its place on the circle with a back-eased arrival, staggered
 * from the center out); the plus glyph rotates into a close mark, tags fade in, and while
 * open the icons bob gently and the orb breathes rings. Tapping again gathers them back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SAT_ANGLES = [-56, -28, 0, 28, 56]; // degrees along the arc, left to right
const RADIUS = 235; // px of the arc, measured from a pivot below the dock
const PIVOT_DROP = 150; // px the arc pivot sits below the orb center
const FLIGHT = 0.8; // seconds of each icon's flight
const STAGGER = 0.07; // seconds between launches, center out
const BLOB_BOB = 4; // px of idle bob while the fan is open
const BOB_SPEED = 2; // radians per second of the bob
// ---------------------------------------------------------------------------------------------

const orb = document.querySelector('[data-orb]');
const plus = document.querySelector('[data-plus]');
const ring = document.querySelector('[data-ring]');
const sats = [...document.querySelectorAll('.sat')];
const tags = sats.map((sat) => sat.querySelector('.tag'));

const clockEl = document.querySelector('[data-clock]');
const pad = (n) => String(n).padStart(2, '0');
let clock = 2 * 3600 + 14 * 60 + 37; // seconds into the session
setInterval(() => {
  clock += 1;
  clockEl.textContent = `${pad(Math.floor(clock / 3600))}:${pad(Math.floor((clock % 3600) / 60))}:${pad(clock % 60)}`;
}, 1000);

let fanned = false;
let bobbing = false;
const base = [];

const arcPoint = (angleDeg) => {
  const a = (angleDeg * Math.PI) / 180;
  return { x: Math.sin(a) * RADIUS, y: PIVOT_DROP - Math.cos(a) * RADIUS };
};

const bob = (time) => {
  if (!bobbing) return;
  sats.forEach((sat, i) => {
    gsap.set(sat, { y: base[i].y + Math.sin(time * BOB_SPEED + i * 0.9) * BLOB_BOB });
  });
};

const ringPulse = gsap.timeline({ repeat: -1, repeatDelay: 0.5, paused: true });
ringPulse
  .fromTo(ring, { scale: 0.85, opacity: 0.6 }, { scale: 1.55, opacity: 0, duration: 1.2, ease: 'power1.out' })
  .to(ring, { opacity: 0, duration: 0.01 });

function fan() {
  fanned = true;
  orb.setAttribute('aria-expanded', 'true');
  sats.forEach((sat, i) => {
    const p = arcPoint(SAT_ANGLES[i]);
    base[i] = p;
    const centerBias = Math.abs(i - (sats.length - 1) / 2);
    gsap.to(sat, {
      x: p.x,
      y: p.y,
      scale: 1,
      opacity: 1,
      rotation: SAT_ANGLES[i] * 0.18,
      duration: FLIGHT,
      ease: 'back.out(1.5)',
      delay: centerBias * STAGGER,
    });
    gsap.to(tags[i], { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out', delay: 0.55 + centerBias * 0.05 });
  });
  gsap.to(plus, { rotation: 45, duration: 0.5, ease: 'back.out(2)' });
  ringPulse.restart();
  gsap.delayedCall(FLIGHT + STAGGER * 2, () => {
    if (fanned) {
      bobbing = true;
      gsap.ticker.add(bob);
    }
  });
}

function gather() {
  fanned = false;
  bobbing = false;
  gsap.ticker.remove(bob);
  orb.setAttribute('aria-expanded', 'false');
  ringPulse.pause();
  gsap.set(ring, { opacity: 0 });
  sats.forEach((sat, i) => {
    const centerBias = Math.abs(i - (sats.length - 1) / 2);
    gsap.to(sat, {
      x: 0,
      y: 0,
      scale: 0.2,
      opacity: 0,
      rotation: 0,
      duration: 0.55,
      ease: 'power3.in',
      delay: centerBias * 0.05,
      overwrite: true,
    });
    gsap.to(tags[i], { opacity: 0, y: 4, duration: 0.2, delay: centerBias * 0.05 });
  });
  gsap.to(plus, { rotation: 0, duration: 0.4, ease: 'power3.out' });
}

orb.addEventListener('click', () => (fanned ? gather() : fan()));
