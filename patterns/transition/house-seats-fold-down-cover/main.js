/**
 * House-seats fold-down cover.
 *
 * A theatre preview page. One click starts the pass: the old copy lifts away,
 * seven rows of red velvet seats tip down from the floor in staggered waves,
 * the house lights die, the curtains part, and the new page glows on the stage.
 * The back link runs the same timeline in reverse, so the house empties again.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 7; // seating rows, front to back
const SEATS_PER_ROW = 9; // seats across each row
const WAVE_START = 0.3; // seconds after the click when the front row tips
const ROW_STAGGER = 0.13; // seconds between successive rows
const SEAT_STAGGER = 0.015; // seconds between seats inside a row
const FLIP_TIME = 0.5; // seconds for one seat to tip upright
const LIGHTS_DIE = 1.28; // seconds after the click when the house lights die
const PART_TIME = 0.5; // seconds the curtains take to part
// ----------------------------------------------------------------------------------------------

const seatsHost = document.querySelector('[data-seats]');
const rows = [];
for (let r = 0; r < ROWS; r++) {
  const row = document.createElement('div');
  row.className = 'row';
  row.style.bottom = `${2.5 + r * 6.6}vh`;
  row.style.width = `${94 - r * 6}%`;
  row.style.zIndex = String(20 - r);
  const seats = [];
  for (let s = 0; s < SEATS_PER_ROW; s++) {
    const seat = document.createElement('div');
    seat.className = 'seat';
    seat.style.height = `${10.5 - r * 0.55}vh`;
    row.appendChild(seat);
    seats.push(seat);
  }
  seatsHost.appendChild(row);
  rows.push(seats);
}

// Opening state: an empty, brightly lit house; the pass and the stage page hidden.
gsap.set(rows.flat(), { rotationX: -74, autoAlpha: 0 });
gsap.set('.dim', { autoAlpha: 0 });
gsap.set('.stagelight', { autoAlpha: 0 });
gsap.set('[data-b]', { autoAlpha: 0 });
gsap.set('.poster', { autoAlpha: 0 });
gsap.set('.again-btn', { autoAlpha: 0 });

const tl = gsap.timeline({ paused: true });

// The old copy leaves before the wave arrives.
tl.to('.intro', { autoAlpha: 0, y: -26, duration: 0.4, ease: 'power2.in' }, 0.05);

// The seats tip down from the floor, front row first, seat by seat.
rows.forEach((seats, r) => {
  seats.forEach((seat, s) => {
    tl.fromTo(
      seat,
      { rotationX: -74, autoAlpha: 0 },
      { rotationX: 0, autoAlpha: 1, duration: FLIP_TIME, ease: 'back.out(1.25)' },
      WAVE_START + r * ROW_STAGGER + s * SEAT_STAGGER
    );
  });
});

// The house lights die and the curtains part on the lit stage.
tl.to(['.sconce.l', '.sconce.r'], { autoAlpha: 0.06, duration: 0.4 }, LIGHTS_DIE);
tl.to('.houseglow', { autoAlpha: 0.1, duration: 0.55, ease: 'power1.inOut' }, LIGHTS_DIE);
tl.to('.dim', { autoAlpha: 0.72, duration: 0.55, ease: 'power1.inOut' }, LIGHTS_DIE);
tl.to('.curtain', { filter: 'brightness(0.42)', duration: 0.55, ease: 'power1.inOut' }, LIGHTS_DIE);
tl.to('.valance', { filter: 'brightness(0.42)', duration: 0.55, ease: 'power1.inOut' }, LIGHTS_DIE);
tl.to('.c-left', { xPercent: -96, duration: PART_TIME, ease: 'power2.inOut' }, LIGHTS_DIE + 0.02);
tl.to('.c-right', { xPercent: 96, duration: PART_TIME, ease: 'power2.inOut' }, LIGHTS_DIE + 0.02);
tl.to('.stagelight', { autoAlpha: 1, duration: 0.5, ease: 'power1.out' }, LIGHTS_DIE + 0.07);

// The new page settles on the stage, complete by about 1.9 s.
tl.fromTo('[data-b]', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' }, LIGHTS_DIE + 0.12);
tl.fromTo('.poster', { autoAlpha: 0, scale: 0.9, rotation: 8 }, { autoAlpha: 1, scale: 1, rotation: 3, duration: 0.4, ease: 'back.out(1.4)' }, LIGHTS_DIE + 0.2);
tl.to('.again-btn', { autoAlpha: 1, duration: 0.25 }, 1.65);

document.querySelector('.go-btn').addEventListener('click', () => {
  if (tl.isActive() || tl.progress() > 0) return;
  tl.play();
});
document.querySelector('.again-btn').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
