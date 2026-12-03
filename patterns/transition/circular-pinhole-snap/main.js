/**
 * Circular pinhole snap transition.
 *
 * A circular clip-path mask contracts from full viewport diagonal down to a tight center
 * pinhole over an optical reticle backdrop, swaps scenes inside the pinhole, and blooms
 * back out to full bleed with a synchronized hairline aperture ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CONTRACT_DURATION = 0.95; // seconds to contract to the center pinhole
const BLOOM_DURATION = 1.05; // seconds to expand back to full bleed
const PINHOLE_PX = 28; // minimum circular radius in pixels at the swap beat
const HOLD = 0.08; // pause at the pinhole before blooming open
const SCALE_PULL = 1.08; // subtle optical zoom on the active image
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power3.out';
// ---------------------------------------------------------------------------------------------

const portal = document.querySelector('[data-portal]');
const ring = document.querySelector('[data-ring]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

let activeIndex = 0;
let busy = false;

const fullRadius = () => Math.ceil(Math.hypot(window.innerWidth / 2, window.innerHeight / 2)) + 8;

const iris = { radius: fullRadius() };

function applyRadius(radius) {
  portal.style.clipPath = `circle(${radius.toFixed(1)}px at 50% 50%)`;
  const diameter = radius * 2;
  ring.style.width = `${diameter.toFixed(1)}px`;
  ring.style.height = `${diameter.toFixed(1)}px`;
}

applyRadius(iris.radius);

function runTransition() {
  if (busy) return;
  busy = true;

  const maxR = fullRadius();
  iris.radius = maxR;
  applyRadius(maxR);

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];
  const currentImg = currentView.querySelector('[data-img]');
  const nextImg = nextView.querySelector('[data-img]');

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Switch Lens' : 'Previous Lens';
      portal.style.clipPath = 'none';
      gsap.set(ring, { opacity: 0 });
      busy = false;
    },
  });

  tl.set(ring, { opacity: 1 }, 0);

  // Contract viewport mask to center pinhole.
  tl.to(iris, {
    radius: PINHOLE_PX,
    duration: CONTRACT_DURATION,
    ease: EASE_IN,
    onUpdate: () => applyRadius(iris.radius),
  }, 0);
  tl.to(currentImg, { scale: SCALE_PULL, duration: CONTRACT_DURATION, ease: EASE_IN }, 0);

  // Swap scenes at pinhole minimum.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
    gsap.set(currentImg, { scale: 1 });
    gsap.set(nextImg, { scale: SCALE_PULL });
  }, CONTRACT_DURATION);

  // Bloom circular mask back to full viewport diagonal.
  const bloomAt = CONTRACT_DURATION + HOLD;
  tl.to(iris, {
    radius: maxR,
    duration: BLOOM_DURATION,
    ease: EASE_OUT,
    onUpdate: () => applyRadius(iris.radius),
  }, bloomAt);
  tl.to(nextImg, { scale: 1, duration: BLOOM_DURATION, ease: EASE_OUT }, bloomAt);
  tl.to(ring, { opacity: 0, duration: 0.25, ease: 'power2.out' }, bloomAt + BLOOM_DURATION - 0.25);
}

trigger.addEventListener('click', runTransition);

window.addEventListener('resize', () => {
  if (!busy) {
    iris.radius = fullRadius();
    portal.style.clipPath = 'none';
  }
});
