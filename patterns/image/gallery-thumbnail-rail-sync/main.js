/**
 * Thumbnail rail sync. Clicking a thumb crossfades the hero photograph through
 * two stacked layers while an accent frame slides along the rail to enclose the
 * active thumbnail; both moves share one duration and ease, so the rail always
 * lands on the new work at the same moment the hero finishes its crossfade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSS = 1.9; // seconds for the hero crossfade and the rail slide
const EASE = 'power3.inOut'; // shared curve for image and indicator
// ---------------------------------------------------------------------------------------------

const WORKS = [
  { src: '/assets/abstract-01.jpg', title: 'Meridian Drift', year: '2024' },
  { src: '/assets/abstract-02.jpg', title: 'Fault Line', year: '2023' },
  { src: '/assets/abstract-03.jpg', title: 'Cold Harbor', year: '2022' },
  { src: '/assets/abstract-04.jpg', title: 'Signal Bloom', year: '2024' },
  { src: '/assets/abstract-05.jpg', title: 'Veil Study', year: '2023' },
  { src: '/assets/abstract-06.jpg', title: 'Undertow', year: '2021' },
];

const heroA = document.querySelector('[data-hero-a]');
const heroB = document.querySelector('[data-hero-b]');
const titleEl = document.querySelector('[data-title]');
const yearEl = document.querySelector('[data-year]');
const countEl = document.querySelector('[data-count]');
const marker = document.querySelector('[data-marker]');
const thumbs = gsap.utils.toArray('.thumb');
let showing = 0;
let top = heroA;
let busy = false;

function placeMarker(i, tween) {
  const thumb = thumbs[i];
  gsap.to(marker, { x: thumb.offsetLeft, width: thumb.offsetWidth, duration: tween ? CROSS : 0, ease: EASE });
}

function hud(i) {
  titleEl.textContent = WORKS[i].title;
  yearEl.textContent = WORKS[i].year;
  countEl.textContent = `${String(i + 1).padStart(2, '0')} — 06`;
}

function select(i) {
  if (busy || i === showing) return;
  busy = true;

  const under = top === heroA ? heroB : heroA;
  under.src = WORKS[i].src;
  under.style.zIndex = '3';
  top.style.zIndex = '2';

  thumbs.forEach((thumb, ti) => thumb.classList.toggle('active', ti === i));
  placeMarker(i, true);

  const tl = gsap.timeline({
    onComplete() {
      showing = i;
      top = under;
      under.style.zIndex = '';
      top.style.zIndex = '';
      busy = false;
    },
  });
  tl.fromTo(under, { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: CROSS, ease: EASE }, 0)
    .to(top, { opacity: 0, duration: CROSS, ease: 'power2.inOut' }, 0)
    .call(hud, [i], CROSS * 0.5);
}

thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => select(i)));
placeMarker(0, false);
