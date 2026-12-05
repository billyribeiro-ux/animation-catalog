/**
 * Blinds strip reveal.
 *
 * The incoming photograph is sliced into vertical slats, each slat carries one slice of the
 * new image via a shared oversized background, and the slats flip open top-edge first in a
 * quick stagger over the old picture. When the last slat lands the base layer is swapped to
 * the new image and the slats are reset for the next change.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 8; // vertical slats in the blind
const FLIP = 1.15; // seconds for one slat to flip open
const STAGGER = 0.17; // seconds between slats
// ---------------------------------------------------------------------------------------------

const SLIDES = [
  { img: '/assets/abstract-05.jpg', title: 'Salt Flat Study', sub: '2024 · Chromogenic print · Uyuni' },
  { img: '/assets/abstract-02.jpg', title: 'Arcs on Linen', sub: '2023 · Screenprint, edition of 12 · Kyoto' },
  { img: '/assets/abstract-07.jpg', title: 'Mosaic Bay', sub: '2025 · Archival pigment print · Molde' },
  { img: '/assets/abstract-08.jpg', title: 'Static Field', sub: '2022 · Silver gelatin · Reykjavík' },
];

const blinds = document.querySelector('[data-blinds]');
const base = document.querySelector('[data-base]');
const meta = document.querySelector('[data-meta]');
const titleEl = document.querySelector('[data-title]');
const subEl = document.querySelector('[data-sub]');
const indexEl = document.querySelector('[data-index]');
const dots = [...document.querySelectorAll('[data-dots] i')];

const slats = [];
for (let i = 0; i < STRIPS; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  slat.style.left = `${(i * 100) / STRIPS}%`;
  slat.style.width = `${100 / STRIPS}%`;
  blinds.appendChild(slat);
  slats.push(slat);
}

const setSlatImage = (slat, i, img) => {
  slat.style.backgroundImage = `url(${img})`;
  slat.style.backgroundSize = `${STRIPS * 100}% 100%`;
  slat.style.backgroundPosition = `${(i / (STRIPS - 1)) * 100}% 0`;
};

const setCaption = (i) => {
  titleEl.textContent = SLIDES[i].title;
  subEl.textContent = SLIDES[i].sub;
  indexEl.textContent = String(i + 1).padStart(2, '0');
  dots.forEach((dot, d) => dot.classList.toggle('on', d === i));
};

let index = 0;
let busy = false;

base.style.backgroundImage = `url(${SLIDES[0].img})`;
slats.forEach((slat, i) => {
  setSlatImage(slat, i, SLIDES[0].img);
  gsap.set(slat, { rotateX: 0, transformOrigin: '50% 0%' });
});

function goTo(dir) {
  if (busy) return;
  busy = true;
  const next = (index + dir + SLIDES.length) % SLIDES.length;
  const slide = SLIDES[next];

  slats.forEach((slat, i) => setSlatImage(slat, i, slide.img));
  gsap.set(slats, { rotateX: -88, transformOrigin: '50% 0%' });

  gsap.timeline({
    onComplete() {
      base.style.backgroundImage = `url(${slide.img})`;
      index = next;
      busy = false;
    },
  })
    .to(slats, {
      rotateX: 0,
      duration: FLIP,
      ease: 'power2.inOut',
      stagger: { each: STAGGER, from: dir > 0 ? 0 : STRIPS - 1 },
    })
    .to(meta, { autoAlpha: 0, y: -12, duration: 0.26, ease: 'power2.in' }, 0.2)
    .call(() => setCaption(next), undefined, 0.48)
    .to(meta, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 0.52);
}

document.querySelector('[data-next]').addEventListener('click', () => goTo(1));
document.querySelector('[data-prev]').addEventListener('click', () => goTo(-1));
