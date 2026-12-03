/**
 * Hero image zoom fade out.
 * Triggering a page leave zooms the hero image forward while fading it and the hero copy out,
 * revealing the destination view beneath. Reversible via the back button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the hero zoom-and-fade leave
const ZOOM_SCALE = 1.32; // target scale of the departing hero image
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const heroView = document.querySelector('[data-view-hero]');
const heroImg = document.querySelector('[data-hero-img]');
const heroCopy = document.querySelectorAll('[data-hero-copy]');
const detailView = document.querySelector('[data-view-detail]');
const leaveBtn = document.querySelector('[data-leave-btn]');
const backBtn = document.querySelector('[data-back-btn]');

let busy = false;

function leaveHero() {
  if (busy) return;
  busy = true;
  gsap.set(detailView, { autoAlpha: 0, scale: 0.96, zIndex: 1 });
  gsap.set(heroView, { zIndex: 2 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(heroView, { autoAlpha: 0, zIndex: 1 });
      gsap.set(detailView, { zIndex: 2 });
      busy = false;
    },
  });

  tl.to(heroImg, { scale: ZOOM_SCALE, opacity: 0, duration: DURATION, ease: EASE }, 0)
    .to(heroCopy, { y: -28, opacity: 0, duration: DURATION * 0.55, ease: 'power2.in' }, 0)
    .to(detailView, { autoAlpha: 1, scale: 1, duration: DURATION * 0.7, ease: 'power2.out' }, DURATION * 0.3);
}

function returnToHero() {
  if (busy) return;
  busy = true;
  gsap.set(heroView, { autoAlpha: 1, zIndex: 2 });
  gsap.set(heroImg, { scale: ZOOM_SCALE, opacity: 0 });
  gsap.set(heroCopy, { y: -28, opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(detailView, { autoAlpha: 0, zIndex: 1 });
      busy = false;
    },
  });

  tl.to(detailView, { autoAlpha: 0, scale: 0.96, duration: DURATION * 0.5, ease: 'power2.in' }, 0)
    .to(heroImg, { scale: 1, opacity: 1, duration: DURATION * 0.85, ease: EASE }, 0.1)
    .to(heroCopy, { y: 0, opacity: 1, duration: DURATION * 0.6, ease: 'power2.out' }, DURATION * 0.35);
}

leaveBtn.addEventListener('click', leaveHero);
backBtn.addEventListener('click', returnToHero);
