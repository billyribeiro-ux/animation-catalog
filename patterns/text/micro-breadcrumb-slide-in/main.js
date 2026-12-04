/**
 * Breadcrumb build-in: on a product page the trail assembles itself — each crumb slides in a
 * beat after the last while the chevron divider between them stroke-draws, and the current
 * page settles in bold at the end. A slow drift on the artwork keeps the section breathing
 * after the entrance so the page never sits fully still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.42; // seconds between crumb arrivals
const CRUMB_DURATION = 0.7; // seconds one crumb takes to slide into place
const SLIDE_X = -18; // px each crumb starts from
const CHEV_DURATION = 0.34; // seconds a chevron divider takes to stroke-draw
const DRIFT_SCALE = 1.05; // peak scale of the slow artwork drift
const DRIFT_DURATION = 7; // seconds per artwork drift half-cycle
const PULSE_OPACITY = 0.35; // dim end of the stock-dot pulse
// ---------------------------------------------------------------------------------------------

const crumbs = [...document.querySelectorAll('.crumb')];
const chevs = [...document.querySelectorAll('.chev polyline')];
const dot = document.querySelector('[data-dot]');

document.fonts.ready.then(() => {
  chevs.forEach((p) => {
    p.style.strokeDasharray = '15.2';
  });
  gsap.set(chevs, { strokeDashoffset: 15.2 });

  const tl = gsap.timeline({ delay: 0.15 });
  tl.from('.top', { autoAlpha: 0, duration: 0.5, ease: 'power2.out' }, 0)
    .from('.product', { autoAlpha: 0, y: 24, duration: 0.9, ease: 'power3.out' }, 0.45);

  crumbs.forEach((crumb, i) => {
    tl.from(crumb, { x: SLIDE_X, autoAlpha: 0, duration: CRUMB_DURATION, ease: 'power3.out' }, 0.35 + i * STAGGER);
  });

  chevs.forEach((p, i) => {
    tl.to(p, { strokeDashoffset: 0, duration: CHEV_DURATION, ease: 'power2.inOut' }, 0.35 + i * STAGGER + STAGGER * 0.5);
  });

  tl.add(
    () => {
      gsap.to(dot, { opacity: PULSE_OPACITY, scale: 0.8, duration: 0.85, yoyo: true, repeat: -1, ease: 'sine.inOut' });
      gsap.to('figure img', { scale: DRIFT_SCALE, duration: DRIFT_DURATION, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    },
    2.2
  );
});
