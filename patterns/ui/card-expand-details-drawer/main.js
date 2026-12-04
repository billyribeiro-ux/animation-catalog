/**
 * Expand-on-hover details drawer. The drawer eases from height 0 to its natural height while
 * the spec rows and the action row fade up a beat apart and the artwork zooms slowly; on
 * leave everything collapses back. Marked rows carry data-item so the stagger stays in one
 * place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 1.25; // seconds for the drawer to reach its natural height
const CLOSE_DURATION = 0.55; // seconds to collapse on leave
const STAGGER = 0.16; // seconds between spec rows and actions
const IMAGE_ZOOM = 1.06; // slow push-in on the artwork while open
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-product-card]');
const drawer = card.querySelector('.drawer');
const items = [...card.querySelectorAll('[data-item]')];
const art = card.querySelector('.art img');

let timeline = null;

const openDrawer = () => {
  if (timeline) timeline.kill();
  timeline = gsap.timeline();
  timeline
    .to(drawer, { height: 'auto', duration: OPEN_DURATION, ease: 'power3.inOut' }, 0)
    .to(art, { scale: IMAGE_ZOOM, duration: OPEN_DURATION + 0.6, ease: 'power2.out' }, 0)
    .fromTo(
      items,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out', stagger: STAGGER, immediateRender: false },
      0.25
    );
  gsap.to(card, {
    y: -4,
    boxShadow: '0 48px 90px -50px rgba(38, 48, 38, 0.65)',
    duration: 0.6,
    ease: 'power2.out',
    overwrite: 'auto',
  });
};

const closeDrawer = () => {
  if (timeline) timeline.kill();
  timeline = gsap.timeline();
  timeline
    .to(items, { autoAlpha: 0, y: -6, duration: 0.2, ease: 'power2.in' }, 0)
    .to(drawer, { height: 0, duration: CLOSE_DURATION, ease: 'power3.inOut' }, 0.06)
    .to(art, { scale: 1, duration: 0.8, ease: 'power2.out' }, 0);
  gsap.to(card, {
    y: 0,
    boxShadow: '0 26px 60px -44px rgba(38, 48, 38, 0.5)',
    duration: 0.6,
    ease: 'power2.out',
    overwrite: 'auto',
  });
};

card.addEventListener('pointerenter', openDrawer);
card.addEventListener('pointerleave', closeDrawer);
