/**
 * Fly-to-cart: clicking Add to Cart clones the product image and launches it along a
 * parabolic Bezier arc into the cart icon in the header, leaving a soft guide trail and
 * popping the bag count on arrival.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT_DURATION = 1.65; // seconds the product image travels to the cart
const ARC_PEAK_Y = 85; // vertical Bezier control-point y (px) keeping the mid-flight arc inside the viewport
const END_SCALE = 0.16; // scale of the thumbnail when it enters the cart
const GHOST_COUNT = 3; // soft motion echoes trailing behind the flying thumbnail
const GHOST_LAG = 0.055; // progress offset between successive echoes
const FLIGHT_EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const cartBtn = document.querySelector('[data-cart]');
const badge = document.querySelector('[data-badge]');
const cartToast = document.querySelector('[data-cart-toast]');
const toastImg = document.querySelector('[data-toast-img]');
const toastText = document.querySelector('[data-toast-text]');
const flightLayer = document.querySelector('[data-flight-layer]');
const flightSvg = document.querySelector('[data-flight-svg]');
const addButtons = [...document.querySelectorAll('[data-add]')];

let itemCount = 0;

function bezierPoint(t, p0, p1, p2) {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
  };
}

function launchToCart(button) {
  const card = button.closest('[data-product]');
  const img = card.querySelector('[data-product-img]');
  const srcRect = img.getBoundingClientRect();
  const destRect = cartBtn.getBoundingClientRect();

  const p0 = {
    x: srcRect.left + srcRect.width * 0.5,
    y: srcRect.top + srcRect.height * 0.5,
  };
  const p2 = {
    x: destRect.left + destRect.width * 0.5,
    y: destRect.top + destRect.height * 0.5,
  };
  const p1 = {
    x: p0.x + (p2.x - p0.x) * 0.42,
    y: ARC_PEAK_Y,
  };

  // Draw a subtle dashed guide arc so the trajectory reads clearly mid-flight.
  const ns = 'http://www.w3.org/2000/svg';
  const arcPath = document.createElementNS(ns, 'path');
  arcPath.setAttribute('d', `M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}`);
  arcPath.setAttribute('fill', 'none');
  arcPath.setAttribute('stroke', 'rgba(200, 241, 105, 0.45)');
  arcPath.setAttribute('stroke-width', '2');
  arcPath.setAttribute('stroke-dasharray', '6 7');
  flightSvg.appendChild(arcPath);

  gsap.fromTo(arcPath, { opacity: 0 }, { opacity: 1, duration: 0.25 });

  // Build trailing echoes and the flying product image clone.
  const ghosts = [];
  for (let index = 0; index < GHOST_COUNT; index++) {
    const ghost = document.createElement('div');
    ghost.className = 'flyer-ghost';
    ghost.style.width = `${srcRect.width}px`;
    ghost.style.height = `${srcRect.height}px`;
    flightLayer.appendChild(ghost);
    ghosts.push(ghost);
  }

  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  flyer.style.width = `${srcRect.width}px`;
  flyer.style.height = `${srcRect.height}px`;
  const clone = document.createElement('img');
  clone.src = img.src;
  clone.alt = '';
  flyer.appendChild(clone);
  flightLayer.appendChild(flyer);

  // Brief tactile feedback on the clicked button.
  gsap.fromTo(button, { scale: 0.96 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
  button.textContent = 'Flying to Bag…';

  const state = { t: 0 };

  function placeAt(el, progress, alpha) {
    const clamped = Math.max(0, Math.min(1, progress));
    const pt = bezierPoint(clamped, p0, p1, p2);
    const scale = 1 - (1 - END_SCALE) * clamped;
    const rot = -10 * Math.sin(clamped * Math.PI) + 14 * clamped;
    gsap.set(el, {
      x: pt.x - srcRect.width * 0.5,
      y: pt.y - srcRect.height * 0.5,
      scale,
      rotation: rot,
      opacity: alpha,
    });
  }

  placeAt(flyer, 0, 1);
  ghosts.forEach((g) => placeAt(g, 0, 0));

  gsap.to(state, {
    t: 1,
    duration: FLIGHT_DURATION,
    ease: FLIGHT_EASE,
    onUpdate() {
      const fade = state.t > 0.88 ? (1 - state.t) / 0.12 : 1;
      placeAt(flyer, state.t, fade);
      ghosts.forEach((ghost, index) => {
        const gt = state.t - (index + 1) * GHOST_LAG;
        const gAlpha = gt <= 0 ? 0 : (0.55 - index * 0.15) * fade;
        placeAt(ghost, gt, gAlpha);
      });
    },
    onComplete() {
      flyer.remove();
      ghosts.forEach((g) => g.remove());
      gsap.to(arcPath, {
        opacity: 0,
        duration: 0.35,
        onComplete: () => arcPath.remove(),
      });

      itemCount += 1;
      badge.textContent = String(itemCount);
      button.textContent = 'Added to Cart';

      gsap.fromTo(
        cartBtn,
        { scale: 1.18, borderColor: '#c8f169' },
        { scale: 1, borderColor: 'rgba(255, 255, 255, 0.16)', duration: 0.65, ease: 'elastic.out(1.2, 0.45)' }
      );
      gsap.fromTo(badge, { scale: 1.6 }, { scale: 1, duration: 0.55, ease: 'back.out(2.4)' });

      toastImg.src = img.src;
      toastText.textContent = `${button.dataset.name} added`;
      gsap.killTweensOf(cartToast);
      gsap.fromTo(
        cartToast,
        { autoAlpha: 0, y: -8 },
        { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );
    },
  });
}

addButtons.forEach((button) => {
  button.addEventListener('click', () => launchToCart(button));
});
