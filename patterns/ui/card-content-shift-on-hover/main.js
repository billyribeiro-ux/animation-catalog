/**
 * Card content shift on hover: hovering a card compresses its top artwork frame to lift the
 * title block upward, revealing a tucked curatorial summary and CTA while the image subtly
 * tracks pointer movement.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_DURATION = 1.15; // seconds for the image frame and content block to shift open
const EASE = 'power2.out'; // arrival curve for the shifted layout
const REST_MEDIA_HEIGHT = 318; // px height of the artwork frame at rest
const OPEN_MEDIA_HEIGHT = 184; // px height of the artwork frame when hovered
const PARALLAX_PX = 22; // px max pointer-follow pan of the artwork inside its frame
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];

cards.forEach((card) => {
  const media = card.querySelector('[data-media]');
  const img = card.querySelector('[data-img]');
  const extra = card.querySelector('[data-extra]');
  const bar = card.querySelector('[data-bar]');
  const sheen = card.querySelector('[data-sheen]');

  const tl = gsap.timeline({ paused: true });
  tl.to(media, { height: OPEN_MEDIA_HEIGHT, duration: SHIFT_DURATION, ease: EASE }, 0)
    .to(img, { scale: 1.07, duration: SHIFT_DURATION, ease: EASE }, 0)
    .to(card, { y: -6, boxShadow: '0 24px 48px rgba(24, 22, 19, 0.14)', duration: SHIFT_DURATION * 0.85, ease: EASE }, 0)
    .to(extra, { opacity: 1, y: 0, duration: SHIFT_DURATION * 0.72, ease: 'power2.out' }, SHIFT_DURATION * 0.22)
    .to(bar, { scaleX: 1, duration: SHIFT_DURATION * 0.85, ease: 'power2.inOut' }, 0.08)
    .to(sheen, { opacity: 1, duration: 0.45, ease: 'power1.out' }, 0);

  const panX = gsap.quickTo(img, 'x', { duration: 0.55, ease: 'power2.out' });
  const panY = gsap.quickTo(img, 'y', { duration: 0.55, ease: 'power2.out' });

  card.addEventListener('pointerenter', () => {
    gsap.set(media, { height: gsap.getProperty(media, 'height') || REST_MEDIA_HEIGHT });
    tl.play();
  });

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    panX(-nx * PARALLAX_PX * 2);
    panY(-ny * PARALLAX_PX * 2);
    const sx = ((event.clientX - rect.left) / rect.width) * 100;
    const sy = ((event.clientY - rect.top) / rect.height) * 100;
    sheen.style.background = `radial-gradient(circle 240px at ${sx.toFixed(1)}% ${sy.toFixed(1)}%, rgba(255, 245, 230, 0.36), transparent 72%)`;
  });

  card.addEventListener('pointerleave', () => {
    tl.reverse();
    panX(0);
    panY(0);
  });
});
