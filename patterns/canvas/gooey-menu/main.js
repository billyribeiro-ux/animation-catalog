/**
 * Gooey menu. The toggle and its five items are plain circles in one layer that an SVG filter
 * turns to goo: a Gaussian blur softens them and a colour matrix sharpens their alpha, so
 * wherever two circles come close their edges melt into a neck that stretches and snaps. A
 * second, unfiltered layer carries the icons and rides exactly the same tweens, so it stays
 * crisp. Opening drips the items out one after another; closing sucks them back in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 150; // px from the toggle's centre to a resting item
const ANGLES = [170, 130, 90, 50, 10]; // degrees of each item, left to right; 90 is straight up
const SPREAD = 0.95; // seconds one item takes to travel out
const STAGGER = 0.09; // seconds between items leaving the toggle
const EASE = 'power2.inOut'; // a slow start and finish give the necks time to show
const SQUASH = 1.16; // how far an item swells as it lands
const BREATH = 1.06; // scale the resting items swell to and from, forever
const BLUR = 10; // px: blur of the goo filter; larger gives longer, stickier necks
// ---------------------------------------------------------------------------------------------

const root = document.querySelector('[data-root]');
const blobs = [...document.querySelectorAll('[data-blob]')];
const items = [...document.querySelectorAll('[data-item]')];
const labels = [...document.querySelectorAll('.label')];
const chips = labels.map((label) => label.firstElementChild);
const toggle = document.querySelector('[data-toggle]');
const toggleBlob = document.querySelector('[data-blob-toggle]');
const glyph = toggle.firstElementChild;
const scene = root.querySelector('[data-scene]');

document.querySelector('[data-blur]').setAttribute('stdDeviation', BLUR);

const SPOTS = ANGLES.map((degree) => {
  const angle = (degree * Math.PI) / 180;
  return [Math.cos(angle) * REACH, -Math.sin(angle) * REACH];
});
// Where each label sits relative to its item: alternately below and above, so none collide.
const LABEL_AT = [58, -58, 58, -58, 58];
const NAMES = ['Bright', 'Coffee', 'Movie', 'Music', 'Night'];

gsap.set(blobs, { scale: 0.5 });
gsap.set(items, { autoAlpha: 0 });
gsap.set(labels, { x: (index) => SPOTS[index][0], y: (index) => SPOTS[index][1] + LABEL_AT[index] });
gsap.set(chips, { xPercent: -50, autoAlpha: 0, y: 8 });

let breath = null;
const spread = gsap.timeline({
  paused: true,
  defaults: { ease: EASE },
  onComplete() {
    // At rest the blobs slowly swell and shrink, so the goo never quite sits still.
    breath = gsap.to(blobs, {
      scale: BREATH,
      duration: (index) => 1.5 + index * 0.25,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      stagger: 0.3,
    });
  },
});

SPOTS.forEach(([x, y], index) => {
  const at = index * STAGGER;
  const landing = at + SPREAD;
  // The icon rides the same x / y tween as its blob, one layer above the filter.
  spread.to([blobs[index], items[index]], { x, y, duration: SPREAD }, at);
  spread.to(blobs[index], { scale: 1, duration: SPREAD * 0.55, ease: 'power2.out' }, at);
  spread.to(items[index], { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, at + SPREAD * 0.5);
  // Landing: a squash that reads as surface tension letting go.
  spread.to(blobs[index], { scale: SQUASH, duration: 0.14, ease: 'power2.out' }, landing);
  spread.to(blobs[index], { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' }, landing + 0.14);
  spread.to(chips[index], { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, landing - 0.2);
});
spread.to(glyph, { rotation: 45, duration: 0.6, ease: 'power3.inOut' }, 0);

let isOpen = false;
function setOpen(next) {
  isOpen = next;
  root.classList.toggle('is-open', isOpen);
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? 'Hide scenes' : 'Show scenes');
  gsap.fromTo([toggleBlob, toggle], { scale: 0.9 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)', overwrite: true });
  if (isOpen) {
    spread.timeScale(1).play();
    return;
  }
  if (breath) breath.kill();
  // Blobs that already grew keep their size; the ones still folded up stay small for next time.
  gsap.set(blobs, { scale: (index) => (spread.time() > index * STAGGER + SPREAD * 0.55 ? 1 : 0.5) });
  spread.timeScale(1.5).reverse();
}

toggle.addEventListener('click', () => setOpen(!isOpen));

items.forEach((item, index) =>
  item.addEventListener('click', () => {
    scene.textContent = `${NAMES[index]} scene on · 3 devices`;
    if (isOpen) setOpen(false);
  }),
);
document.addEventListener('pointerdown', (event) => {
  if (isOpen && !root.contains(event.target)) setOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) setOpen(false);
});

gsap.from('.copy > *', { autoAlpha: 0, y: 22, duration: 1, stagger: 0.08, ease: 'power3.out' });
gsap.from('.widget', { autoAlpha: 0, y: 30, duration: 1.1, ease: 'power3.out' });
gsap.from('.topbar', { autoAlpha: 0, duration: 1.1, ease: 'power2.out' });
