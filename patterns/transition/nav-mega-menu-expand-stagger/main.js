/**
 * Mega menu expansion with staggered left-to-right columns.
 *
 * The panel unveils downward through an animated inset clip-path so columns never stretch
 * during expansion. Vertical hairlines draw down and each of the four columns rises into
 * view sequentially from left to right.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_DURATION = 1.15; // seconds for the mega menu container clip-path to expand
const COL_DURATION = 0.85; // seconds for each column to rise and fade in
const COL_STAGGER = 0.25; // seconds between successive columns across the row
const COL_OFFSET_Y = 34; // vertical travel distance in px for each column
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const secondaryTriggers = [...document.querySelectorAll('[data-secondary]')];
const chevron = document.querySelector('[data-chevron]');
const veil = document.querySelector('[data-veil]');
const mega = document.querySelector('[data-mega]');
const cols = [...document.querySelectorAll('[data-col]')];
const rules = [...document.querySelectorAll('[data-rule]')];
const picks = [...document.querySelectorAll('[data-pick]')];
const closeLink = document.querySelector('[data-close-link]');
const heroKicker = document.querySelector('[data-hero-kicker]');
const heroTitle = document.querySelector('[data-hero-title]');
const heroCopy = document.querySelector('[data-hero-copy]');
const heroImg = document.querySelector('[data-hero-img]');

const SHOWCASE = [
  {
    kicker: 'Optical Architecture · Jena',
    title: 'Glass ground to resolve stillness.',
    copy: 'Precision medium-format systems and apochromatic cinema lenses assembled by hand for archival documentation and natural-light cinematography.',
    img: '/assets/abstract-08.jpg',
  },
  {
    kicker: 'Cinema Series · T1.5',
    title: 'Zero breathing across the full focus throw.',
    copy: 'Internal floating elements keep framing locked from close focus to infinity with unified iris and focus gear rings.',
    img: '/assets/abstract-05.jpg',
  },
  {
    kicker: 'Calibration Bench · Lab',
    title: 'Every mount collimated to two microns.',
    copy: 'Individual MTF certificates and spectral transmission charts accompany every lens and technical camera body.',
    img: '/assets/abstract-04.jpg',
  },
];

let isOpen = false;
let menuTl = null;

function setOpen(open) {
  isOpen = open;
  trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  mega.setAttribute('aria-hidden', open ? 'false' : 'true');

  if (menuTl) menuTl.kill();
  menuTl = gsap.timeline();

  if (open) {
    gsap.set(mega, { visibility: 'visible', clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(cols, { autoAlpha: 0, y: COL_OFFSET_Y });
    gsap.set(rules, { scaleY: 0 });
    menuTl
      .to(veil, { autoAlpha: 1, duration: PANEL_DURATION * 0.9, ease: 'power2.out' }, 0)
      .to(chevron, { rotation: 225, y: 2, duration: 0.65, ease: EASE }, 0)
      .to(mega, { clipPath: 'inset(0% 0% 0% 0%)', duration: PANEL_DURATION, ease: EASE }, 0)
      .to(rules, { scaleY: 1, duration: 0.75, stagger: COL_STAGGER * 0.9, ease: 'power2.out' }, 0.32)
      .to(
        cols,
        { autoAlpha: 1, y: 0, duration: COL_DURATION, stagger: COL_STAGGER, ease: 'power2.out' },
        0.28
      );
  } else {
    menuTl
      .to(cols, { autoAlpha: 0, y: 16, duration: 0.35, stagger: 0.05, ease: 'power2.in' }, 0)
      .to(rules, { scaleY: 0, duration: 0.3, ease: 'power2.in' }, 0.05)
      .to(chevron, { rotation: 45, y: -2, duration: 0.5, ease: EASE }, 0.1)
      .to(
        mega,
        {
          clipPath: 'inset(0% 0% 100% 0%)',
          duration: PANEL_DURATION * 0.7,
          ease: EASE,
          onComplete: () => gsap.set(mega, { visibility: 'hidden' }),
        },
        0.15
      )
      .to(veil, { autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0.15);
  }
}

trigger.addEventListener('click', () => setOpen(!isOpen));
secondaryTriggers.forEach((btn) => btn.addEventListener('click', () => setOpen(!isOpen)));
veil.addEventListener('click', () => setOpen(false));
closeLink.addEventListener('click', (event) => {
  event.preventDefault();
  setOpen(false);
});

picks.forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = SHOWCASE[Number(btn.dataset.pick)];
    heroKicker.textContent = view.kicker;
    heroTitle.textContent = view.title;
    heroCopy.textContent = view.copy;
    heroImg.src = view.img;
    setOpen(false);
  });
});

gsap.set(veil, { autoAlpha: 0 });
gsap.set(mega, { visibility: 'hidden', clipPath: 'inset(0% 0% 100% 0%)' });
