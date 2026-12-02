/**
 * Coverflow. Every cover is placed from its signed distance to the centre: the distance sets
 * its horizontal offset, how far it has turned away, how deep it sits and how much it is
 * dimmed. Bringing another cover to the middle tweens one fractional index, so the whole shelf
 * turns together and continuously instead of stepping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = 3; // cover that sits in the middle at first
const STEP = 164; // px between neighbouring covers
const ANGLE = 46; // degrees a cover turns away once it leaves the centre
const CENTRE_Z = 70; // px the centred cover is lifted toward the viewer
const DEPTH = 112; // px each step away from the centre pushes a cover back
const DIM = 0.17; // shade opacity per step away from the centre
const VISIBLE = 3; // covers shown on each side of the middle
const SLIDE = 0.9; // seconds to bring another cover to the middle
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const flow = document.querySelector('[data-flow]');
const covers = gsap.utils.toArray('[data-cover]');
const albums = covers.map((cover) => cover.dataset.album.split('|'));
const caption = document.querySelector('[data-caption]');
const title = document.querySelector('[data-title]');
const artist = document.querySelector('[data-artist]');
const counter = document.querySelector('[data-current]');
const prev = document.querySelector('[data-prev]');
const next = document.querySelector('[data-next]');
const pad = (value) => String(value).padStart(2, '0');

// Fractional while the shelf is turning; whole numbers mean a cover is centred.
const position = { index: START };
let current = -1;

function layout() {
  covers.forEach((cover, i) => {
    const distance = i - position.index;
    const away = Math.abs(distance);
    const side = gsap.utils.clamp(-1, 1, distance); // -1 left, 0 centre, 1 right
    gsap.set(cover, {
      x: distance * STEP,
      rotateY: -side * ANGLE,
      z: CENTRE_Z * (1 - Math.min(away, 1)) - away * DEPTH,
      opacity: gsap.utils.clamp(0, 1, (VISIBLE - away) * 2),
      zIndex: 30 - Math.round(away * 10),
      '--dim': Math.min(away, 2.5) * DIM,
    });
  });
}

function goTo(requested) {
  const target = gsap.utils.clamp(0, covers.length - 1, requested);
  if (target === current) return;
  current = target;
  gsap.to(position, { index: target, duration: SLIDE, ease: EASE, onUpdate: layout, overwrite: true });

  covers.forEach((cover, i) => {
    if (i === target) cover.setAttribute('aria-current', 'true');
    else cover.removeAttribute('aria-current');
  });
  prev.disabled = target === 0;
  next.disabled = target === covers.length - 1;

  // The caption swaps while the new cover is still turning in.
  gsap
    .timeline()
    .to(caption, { autoAlpha: 0, y: 10, duration: 0.25, ease: 'power2.in' }, 0)
    .add(() => {
      title.textContent = albums[target][0];
      artist.textContent = albums[target][1];
      counter.textContent = pad(target + 1);
    })
    .to(caption, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, SLIDE * 0.45);
}

covers.forEach((cover, i) => cover.addEventListener('click', () => goTo(i)));
prev.addEventListener('click', () => goTo(current - 1));
next.addEventListener('click', () => goTo(current + 1));
flow.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') goTo(current - 1);
  if (event.key === 'ArrowRight') goTo(current + 1);
});

layout();
current = START;
covers[START].setAttribute('aria-current', 'true');
prev.disabled = true;
