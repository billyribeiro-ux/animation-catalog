/**
 * Stacked Ticket Stubs.
 *
 * Four perforated event passes enter from below on scroll and settle into a physical stack
 * with slight alternating rest angles and subtle vertical fan offsets, while earlier cards
 * gently compress beneath each arriving pass.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the card stack lags behind scroll
const REST_ANGLES = [-3.2, 2.5, -2.1, 1.9]; // resting rotation in degrees for each ticket
const REST_Y = [-30, -10, 10, 30]; // resting vertical offset so stacked edges peek cleanly
const ENTRY_Y = 620; // vertical pixels below center where incoming tickets start
const ENTRY_TILT = 11; // extra tilt in degrees while an incoming ticket rises
// ---------------------------------------------------------------------------------------------

const tickets = [...document.querySelectorAll('[data-ticket]')];
const rosterRows = [...document.querySelectorAll('[data-roster]')];
const fill = document.querySelector('[data-fill]');

// Set resting initial states outside the scrubbed timeline so scroll 0 renders card 1 cleanly.
tickets.forEach((ticket, i) => {
  if (i === 0) {
    gsap.set(ticket, { y: REST_Y[0], rotation: REST_ANGLES[0], scale: 1, opacity: 1 });
  } else {
    const enterTilt = i % 2 === 1 ? ENTRY_TILT : -ENTRY_TILT;
    gsap.set(ticket, { y: ENTRY_Y, rotation: enterTilt, scale: 1.04, opacity: 0.96 });
  }
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      rosterRows.forEach((row, i) => {
        row.classList.toggle('stacked', i === 0 || p >= (i - 0.35) / (tickets.length - 1));
      });
    },
  },
});

// Anchor full 0..1 timeline duration on the progress bar.
timeline.to(fill, { scaleX: 1, duration: 1, ease: 'none' }, 0);

const stepCount = tickets.length - 1;
const stepSpan = 1 / stepCount;

for (let i = 1; i < tickets.length; i++) {
  const start = (i - 1) * stepSpan + 0.02;
  const dur = stepSpan - 0.04;

  timeline.to(
    tickets[i],
    {
      y: REST_Y[i],
      rotation: REST_ANGLES[i],
      scale: 1,
      opacity: 1,
      duration: dur,
      ease: 'power2.out',
    },
    start,
  );

  // Gently compress already-stacked passes underneath as each new ticket lands.
  for (let prev = 0; prev < i; prev++) {
    const depth = i - prev;
    timeline.to(
      tickets[prev],
      {
        scale: 1 - depth * 0.032,
        y: REST_Y[prev] - depth * 6,
        duration: dur,
        ease: 'power2.out',
      },
      start,
    );
  }
}
