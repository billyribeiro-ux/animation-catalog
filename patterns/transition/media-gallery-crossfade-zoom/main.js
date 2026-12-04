/**
 * Lightbox crossfade with directional drift. The outgoing photograph eases away in the
 * direction of travel while shrinking a touch; the incoming one arrives from the far side,
 * settling from a slight over-zoom. Caption, counter and filmstrip follow at mid-fade, so
 * the eye reads one continuous lateral move through the set.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // seconds for the crossfade
const DRIFT = 5; // percent of the frame the photos drift along the travel direction
const IN_ZOOM = 1.06; // scale the incoming photo starts from; over 1 reads as a soft push-in
const OUT_ZOOM = 0.965; // scale the outgoing photo settles to
// ---------------------------------------------------------------------------------------------

const WORKS = [
  { src: '/assets/abstract-02.jpg', title: 'Annealed Torus II', note: 'Cast aluminium, lost wax — 2024' },
  { src: '/assets/abstract-04.jpg', title: 'Ribbon Study IV', note: 'Turned steel on oak plinth — 2023' },
  { src: '/assets/abstract-07.jpg', title: 'Chrome Fold', note: 'Pressed sheet, single fold — 2025' },
  { src: '/assets/abstract-03.jpg', title: 'Mesh Gradient No. 5', note: 'Dye sublimation on aluminium — 2024' },
];

const layers = [...document.querySelectorAll('[data-layer]')];
const caption = document.querySelector('[data-caption]');
const title = document.querySelector('[data-title]');
const note = document.querySelector('[data-note]');
const counter = document.querySelector('[data-index]');
const thumbs = document.querySelector('[data-thumbs]');

WORKS.forEach((work) => {
  new Image().src = work.src;
});

let index = 0;
let front = 0;
let busy = false;

const dots = WORKS.map((work, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'thumb' + (i === 0 ? ' on' : '');
  b.setAttribute('aria-label', work.title);
  const img = document.createElement('img');
  img.src = work.src;
  img.alt = '';
  b.appendChild(img);
  b.addEventListener('click', () => {
    if (i !== index) go(i, i > index ? 1 : -1);
  });
  thumbs.appendChild(b);
  return b;
});

gsap.set(layers[1], { autoAlpha: 0 });

function go(next, dir) {
  if (busy || next === index) return;
  busy = true;
  const out = layers[front];
  const inn = layers[1 - front];
  front = 1 - front;
  index = next;
  inn.querySelector('img').src = WORKS[next].src;

  gsap.set(inn, { zIndex: 3, autoAlpha: 0, xPercent: DRIFT * dir, scale: IN_ZOOM });
  gsap.set(out, { zIndex: 2 });
  gsap.to(inn, { autoAlpha: 1, xPercent: 0, scale: 1, duration: DURATION, ease: 'power2.out', delay: 0.12 });
  gsap.to(out, {
    autoAlpha: 0,
    xPercent: -DRIFT * dir,
    scale: OUT_ZOOM,
    duration: DURATION * 0.85,
    ease: 'power2.inOut',
    delay: 0.08,
  });

  gsap
    .timeline({ onComplete: () => (busy = false) })
    .to(caption, { autoAlpha: 0, y: dir * 8, duration: 0.32, ease: 'power2.in' })
    .add(() => {
      title.textContent = WORKS[next].title;
      note.textContent = WORKS[next].note;
      counter.textContent = String(next + 1).padStart(2, '0');
      dots.forEach((d, i) => d.classList.toggle('on', i === next));
    })
    .fromTo(caption, { y: dir * -10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' });
}

document.querySelector('[data-next]').addEventListener('click', () => go((index + 1) % WORKS.length, 1));
document.querySelector('[data-prev]').addEventListener('click', () => go((index + WORKS.length - 1) % WORKS.length, -1));
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') go((index + 1) % WORKS.length, 1);
  if (e.key === 'ArrowLeft') go((index + WORKS.length - 1) % WORKS.length, -1);
});
