/**
 * Staggered menu items sliding down into clipped slots.
 *
 * Each navigation item sits inside an overflow-clipped slot and drops downward from above
 * its resting line with a crisp top-to-bottom stagger, while each row's bottom hairline
 * sweeps across from left to right.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ITEM_DURATION = 0.82; // seconds for each menu row to slide down into position
const ITEM_STAGGER = 0.21; // seconds between successive menu items cascading downward
const SLIDE_DISTANCE = -62; // starting vertical offset in px above the slot
const RULE_DURATION = 0.65; // seconds for each bottom divider to draw left to right
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const overlay = document.querySelector('[data-overlay]');
const items = [...document.querySelectorAll('[data-item]')];
const rules = [...document.querySelectorAll('[data-rule]')];
const heroLabel = document.querySelector('[data-hero-label]');
const heroTitle = document.querySelector('[data-hero-title]');
const heroDesc = document.querySelector('[data-hero-desc]');
const heroImg = document.querySelector('[data-hero-img]');

const PROGRAMS = [
  {
    label: 'Rooms A1 — A6 · Permanent',
    title: 'Post-War Constructivism & Light.',
    desc: 'Monochrome reliefs, suspended wire studies, and early architectural maquettes presented in chronological dialogue.',
    img: '/assets/abstract-04.jpg',
  },
  {
    label: 'Main Hall · Oct — Feb',
    title: 'Harmonic Pendulums & Acoustic Brass.',
    desc: 'Six rooms of suspended kinetic works tracing slow interference patterns across raw plaster walls and resonant concrete floors.',
    img: '/assets/abstract-03.jpg',
  },
  {
    label: 'Vault Level · Daily',
    title: 'Sixteen-Channel Resonant Chambers.',
    desc: 'Site-specific electroacoustic compositions tuned to the standing waves of the lower stone cisterns.',
    img: '/assets/abstract-06.jpg',
  },
];

let isOpen = false;
let menuTl = null;

function setMenuOpen(open) {
  isOpen = open;
  trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
  btnLabel.textContent = open ? 'Close Index' : 'Season Index';

  if (menuTl) menuTl.kill();
  menuTl = gsap.timeline();

  if (open) {
    gsap.set(items, { y: SLIDE_DISTANCE, autoAlpha: 0 });
    gsap.set(rules, { scaleX: 0 });
    menuTl
      .to(overlay, { autoAlpha: 1, duration: 0.48, ease: 'power2.out' }, 0)
      .to(
        items,
        { y: 0, autoAlpha: 1, duration: ITEM_DURATION, stagger: ITEM_STAGGER, ease: EASE },
        0.16
      )
      .to(
        rules,
        { scaleX: 1, duration: RULE_DURATION, stagger: ITEM_STAGGER, ease: 'power2.inOut' },
        0.32
      );
  } else {
    menuTl
      .to(rules, { scaleX: 0, duration: 0.28, stagger: { each: 0.04, from: 'end' }, ease: 'power2.in' }, 0)
      .to(
        items,
        {
          y: SLIDE_DISTANCE * 0.75,
          autoAlpha: 0,
          duration: 0.42,
          stagger: { each: 0.06, from: 'end' },
          ease: 'power2.in',
        },
        0.04
      )
      .to(overlay, { autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, 0.28);
  }
}

trigger.addEventListener('click', () => setMenuOpen(!isOpen));

items.forEach((row) => {
  row.addEventListener('click', () => {
    const view = PROGRAMS[Number(row.dataset.pick)];
    heroLabel.textContent = view.label;
    heroTitle.textContent = view.title;
    heroDesc.textContent = view.desc;
    heroImg.src = view.img;
    setMenuOpen(false);
  });
});

gsap.set(overlay, { autoAlpha: 0 });
gsap.set(items, { y: SLIDE_DISTANCE, autoAlpha: 0 });
gsap.set(rules, { scaleX: 0 });
