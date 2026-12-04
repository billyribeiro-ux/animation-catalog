/**
 * Kinetic marquee band transition: clicking a nav link sends a giant tilted marquee band
 * across the viewport. Its huge headline strip accelerates as the band crosses, the page
 * swaps behind it at mid-traverse, and the band exits left with the new view in place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSSING = 2.3; // seconds for the band to travel across the viewport
const TILT = -6.5; // degrees the band is tilted
const MARQUEE_SPEED = 320; // px per second the headline strip drifts while idle
const SPRINT = 6; // marquee speed multiplier at the middle of the crossing
const SWAP_AT = 0.5; // share of the crossing where the views swap
// ---------------------------------------------------------------------------------------------

const band = document.querySelector('[data-band]');
const track = document.querySelector('[data-track]');
const halves = [...document.querySelectorAll('[data-half]')];
const views = {
  studio: document.querySelector('[data-view="studio"]'),
  work: document.querySelector('[data-view="work"]'),
};
const links = [...document.querySelectorAll('[data-nav]')];
const LABELS = { studio: 'Studio', work: 'Selected work' };
let current = 'studio';
let busy = false;
let marquee = null;

function buildMarquee(label) {
  halves.forEach((half) => {
    half.textContent = (label + '   ✳   ').repeat(5);
  });
  if (marquee) marquee.kill();
  marquee = gsap.fromTo(
    track,
    { xPercent: 0 },
    { xPercent: -50, ease: 'none', duration: halves[0].offsetWidth / MARQUEE_SPEED, repeat: -1 }
  );
}

buildMarquee('Studio');
gsap.set(band, { rotation: TILT, xPercent: 118 });
gsap.set(views.work, { autoAlpha: 0 });

function goTo(key) {
  if (busy || key === current || !views[key]) return;
  busy = true;
  const from = views[current];
  const to = views[key];
  buildMarquee(LABELS[key]);
  const swap = CROSSING * SWAP_AT;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });
  tl.set(band, { xPercent: 118 })
    .to(band, { xPercent: -118, duration: CROSSING, ease: 'power1.inOut' }, 0)
    .to(marquee, { timeScale: SPRINT, duration: 0.5, ease: 'power1.in' }, 0)
    .to(marquee, { timeScale: 1, duration: 0.9, ease: 'power2.out' }, 0.6)
    .to(from, { autoAlpha: 0, xPercent: -7, duration: 0.5, ease: 'power2.in' }, swap - 0.3)
    .set(from, { xPercent: 0 }, swap)
    .fromTo(to, { autoAlpha: 0, xPercent: 6 }, { autoAlpha: 1, xPercent: 0, duration: 0.65, ease: 'power2.out' }, swap)
    .add(() => {
      current = key;
      links.forEach((link) => link.classList.toggle('is-active', link.dataset.nav === key));
    }, swap);
}

links.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(link.dataset.nav);
  });
});
