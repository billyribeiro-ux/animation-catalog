/**
 * Hover fill stripes: parallel horizontal ribbon bands sweep left-to-right in a tight
 * staircase stagger on pointerenter, then flip their transform origin to the right edge so
 * they sweep straight through and exit cleanly on pointerleave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIPE_COUNT = 6; // horizontal bands per row
const STRIPE_DURATION = 0.68; // seconds for each stripe to sweep across
const STRIPE_STAGGER = 0.085; // seconds between successive stripes entering
const LEAVE_DURATION = 0.5; // seconds for each stripe to exit off the right edge
const LEAVE_STAGGER = 0.055; // seconds between stripes exiting
const ENTER_EASE = 'power3.out';
const LEAVE_EASE = 'power2.inOut';
const BAND_COLORS = ['#eb3868', '#e13161', '#d62a59', '#cb2451', '#c01f4a', '#b51a43'];
// ---------------------------------------------------------------------------------------------

const activeOut = document.querySelector('[data-active]');

document.querySelectorAll('[data-track]').forEach((row) => {
  const holder = row.querySelector('[data-stripes]');
  const name = row.querySelector('[data-name]');
  const arrow = row.querySelector('[data-arrow]');

  const stripes = [];
  for (let i = 0; i < STRIPE_COUNT; i++) {
    const band = document.createElement('div');
    band.className = 'stripe';
    band.style.background = BAND_COLORS[i % BAND_COLORS.length];
    holder.appendChild(band);
    stripes.push(band);
  }
  gsap.set(stripes, { scaleX: 0, transformOrigin: '0% 50%' });

  let stripeTween = null;

  row.addEventListener('pointerenter', () => {
    activeOut.textContent = row.dataset.title || 'ACTIVE';
    stripeTween?.kill();
    gsap.set(stripes, { transformOrigin: '0% 50%' });
    stripeTween = gsap.to(stripes, {
      scaleX: 1,
      duration: STRIPE_DURATION,
      stagger: STRIPE_STAGGER,
      ease: ENTER_EASE,
    });
    gsap.to(name, { x: 14, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
    gsap.to(arrow, { rotation: -45, x: 4, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
  });

  row.addEventListener('pointerleave', () => {
    stripeTween?.kill();
    gsap.set(stripes, { transformOrigin: '100% 50%' });
    stripeTween = gsap.to(stripes, {
      scaleX: 0,
      duration: LEAVE_DURATION,
      stagger: LEAVE_STAGGER,
      ease: LEAVE_EASE,
    });
    gsap.to(name, { x: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(arrow, { rotation: 0, x: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
  });
});
