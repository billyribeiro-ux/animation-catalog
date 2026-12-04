/**
 * Coverflow track. Seven covers sit in a 3D row under one perspective: the
 * active cover faces the viewer flat, each step sideways pushes a cover further
 * back, closer to the edge and turned inward. Clicking rolls the whole shelf to
 * the next pressing; every cover tweens to its new slot in one pass.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 235; // px between neighbouring slots on the x axis
const ANGLE = 38; // degrees a flanking cover turns inward per step
const DEPTH = 170; // px each step pushes a cover behind the plane
const DURATION = 1.15; // seconds one roll takes
const RECORDS = [
  ['/assets/abstract-01.jpg', 'Mesh Garden', 'Vela Interiors'],
  ['/assets/abstract-02.jpg', 'Ash Coat', 'Noor Baqri'],
  ['/assets/abstract-03.jpg', 'Harbor Fog', 'The Tide Desk'],
  ['/assets/abstract-04.jpg', 'Ink Pleats', 'Sona Hale'],
  ['/assets/abstract-05.jpg', 'Ember Wrap', 'Field Record'],
  ['/assets/abstract-07.jpg', 'Fog Knit', 'Cass Neary'],
  ['/assets/abstract-08.jpg', 'Mosaic Wall', 'Studio Ortet'],
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const stage = document.querySelector('[data-stage]');
const titleEl = document.querySelector('[data-title]');
const artistEl = document.querySelector('[data-artist]');
const indexEl = document.querySelector('[data-index]');
const dotsWrap = document.querySelector('[data-dots]');

const count = RECORDS.length;
let active = 0;

const covers = RECORDS.map(([src]) => {
  const el = document.createElement('figure');
  el.className = 'cover';
  el.innerHTML = `<img src="${src}" alt="" />`;
  track.appendChild(el);
  return el;
});

const dots = RECORDS.map(() => {
  const dot = document.createElement('span');
  dotsWrap.appendChild(dot);
  return dot;
});

// Shortest signed slot of cover i relative to the active one: -3 .. +3.
const slotOf = (i) => {
  let s = (((i - active) % count) + count) % count;
  if (s > count / 2) s -= count;
  return s;
};

function layout(first) {
  covers.forEach((el, i) => {
    const s = slotOf(i);
    const far = Math.abs(s);
    gsap.set(el, { zIndex: 50 - far });
    gsap.to(el, {
      x: s * SPACING,
      z: -far * DEPTH,
      rotationY: s * ANGLE,
      filter: `brightness(${(1 - far * 0.26).toFixed(3)})`,
      duration: first ? 0 : DURATION,
      ease: 'power3.inOut',
      overwrite: 'auto',
    });
  });
  dots.forEach((dot, i) => dot.classList.toggle('on', i === active));
  titleEl.textContent = RECORDS[active][1];
  artistEl.textContent = RECORDS[active][2];
  indexEl.textContent = String(active + 1).padStart(2, '0');
  if (!first) gsap.fromTo('.plate', { opacity: 0.25 }, { opacity: 1, duration: 0.5, ease: 'power2.out' });
}

layout(true);
stage.addEventListener('click', () => {
  active = (active + 1) % count;
  layout(false);
});
