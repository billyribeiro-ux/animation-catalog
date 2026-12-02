/**
 * Hover button background slide.
 *
 * A clipped fill layer slides vertically from the bottom edge of the button on pointer enter
 * while the label and arrow invert to light ink.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.05; // seconds for the background fill to slide across the button
const EASE = 'power3.inOut'; // vertical slide easing curve
const INK_REST = '#181512'; // label color at rest
const INK_ACTIVE = '#faf7f2'; // label color when filled
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-slide-btn]');
const bgFill = document.querySelector('[data-bg-fill]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');

const hoverTl = gsap.timeline({ paused: true });
hoverTl
  .to(bgFill, { yPercent: -102, duration: SLIDE_DURATION, ease: EASE }, 0)
  .to([label, arrow], { color: INK_ACTIVE, duration: SLIDE_DURATION * 0.65, ease: 'power2.inOut' }, 0.15)
  .to(button, { borderColor: '#d94826', duration: SLIDE_DURATION * 0.65, ease: 'power2.inOut' }, 0.15)
  .to(arrow, { x: 6, y: -4, duration: SLIDE_DURATION, ease: 'power2.out' }, 0);

button.addEventListener('pointerenter', () => hoverTl.play());
button.addEventListener('pointerleave', () => {
  hoverTl.reverse();
  gsap.to([label, arrow], { color: INK_REST, duration: 0.35, overwrite: false });
});
button.addEventListener('focus', () => hoverTl.play());
button.addEventListener('blur', () => hoverTl.reverse());
