/**
 * Day/night sky toggle. One reversible timeline crossfades the day and night sky layers,
 * sinks the sun, raises a crescent moon, staggers the stars in and darkens the dunes; playing
 * it forward reaches midnight, reversing it returns to golden hour. The stars twinkle on a
 * loop of their own, hidden behind the day layer until night falls.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 90;
const FADE = 1.5; // seconds for the sky layers to crossfade
const SUN_SET = 1.05; // seconds for the sun to sink away
const MOON_RISE = 1.1; // seconds for the crescent to rise
const STAR_TIME = 0.45; // seconds each star takes to appear
const STAR_STAGGER = 0.013; // seconds between neighbouring stars
const NIGHT_PAGE = '#0b101d';
const DAY_PAGE = '#0e1116';
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('.sky');
const skySwitch = document.querySelector('.sky-switch');
const dayBtn = skySwitch.querySelector('[data-mode="day"]');
const nightBtn = skySwitch.querySelector('[data-mode="night"]');
const nightLayer = sky.querySelector('.night');

// Scatter the stars once. They live inside the night layer, so the layer's opacity hides them.
const stars = [];
for (let index = 0; index < STAR_COUNT; index++) {
  const star = document.createElement('i');
  star.className = 'star';
  const size = 1 + Math.random() * 2;
  star.style.width = `${size.toFixed(2)}px`;
  star.style.height = `${size.toFixed(2)}px`;
  star.style.left = `${(Math.random() * 100).toFixed(2)}%`;
  star.style.top = `${(Math.random() * 76).toFixed(2)}%`;
  star.dataset.o = (0.45 + Math.random() * 0.55).toFixed(2);
  nightLayer.appendChild(star);
  stars.push(star);
}
// The twinkle loop runs behind the day layer at rest, so the idle page still settles to a
// still frame; it only becomes visible once night falls.
stars.forEach((star) => {
  gsap.to(star, {
    scale: 'random(0.7, 1.35)',
    duration: 'random(1.4, 2.6)',
    delay: 'random(0, 2)',
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });
});

const ACTIVE = { day: '#ffd98a', night: '#b9c8ff' };
const IDLE = 'rgba(255, 255, 255, 0.58)';
gsap.set(dayBtn, { color: ACTIVE.day });
gsap.set(nightBtn, { color: IDLE });

const night = gsap.timeline({ paused: true });
night
  .to('.layer.day', { opacity: 0, duration: FADE, ease: 'power1.inOut' }, 0)
  .to('.layer.night', { opacity: 1, duration: FADE, ease: 'power1.inOut' }, FADE * 0.1)
  .to('.sun', { y: 84, scale: 0.85, opacity: 0, duration: SUN_SET, ease: 'power2.in' }, 0)
  .to('.cloud', { x: (i) => (i % 2 ? -80 : 70), opacity: 0, duration: 1.15, stagger: 0.07, ease: 'power2.in' }, 0.05)
  .to('.dune.back', { backgroundColor: '#1d2547', duration: 1.3, ease: 'power1.inOut' }, 0.15)
  .to('.dune.front', { backgroundColor: '#131b39', duration: 1.3, ease: 'power1.inOut' }, 0.2)
  .fromTo('.moon-wrap', { y: 46, opacity: 0, scale: 0.8 }, { y: 0, opacity: 1, scale: 1, duration: MOON_RISE, ease: 'power2.out' }, 0.4)
  .fromTo(
    '.star',
    { opacity: 0 },
    { opacity: (i, target) => Number(target.dataset.o), duration: STAR_TIME, stagger: { each: STAR_STAGGER, from: 'random' }, ease: 'power1.out' },
    0.5
  )
  .to('.cap-day', { opacity: 0, yPercent: -45, duration: 0.5, ease: 'power2.in' }, 0.1)
  .fromTo('.cap-night', { opacity: 0, yPercent: 45 }, { opacity: 1, yPercent: 0, duration: 0.5, ease: 'power2.out' }, 0.35)
  .to([document.documentElement, document.body], { backgroundColor: NIGHT_PAGE, duration: 1.5, ease: 'power1.inOut' }, 0);

let nightMode = false;
skySwitch.addEventListener('click', () => {
  nightMode = !nightMode;
  if (nightMode) night.play();
  else night.reverse();
  gsap.to(dayBtn, { color: nightMode ? IDLE : ACTIVE.day, duration: 0.4, overwrite: 'auto' });
  gsap.to(nightBtn, { color: nightMode ? ACTIVE.night : IDLE, duration: 0.4, overwrite: 'auto' });
});
