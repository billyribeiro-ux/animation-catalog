/**
 * Venetian blinds view transition.
 *
 * Horizontal architectural slats tilt shut in 3D perspective from top to bottom to cover the
 * outgoing view, hold briefly while the underlying plate swaps, then rotate open in a staggered
 * wave to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 12; // number of horizontal louver slats across the viewport
const CLOSE_DURATION = 0.34; // seconds for a single slat to tilt shut
const CLOSE_STAGGER = 0.032; // seconds between successive slats closing
const OPEN_DURATION = 0.38; // seconds for a single slat to tilt open
const OPEN_STAGGER = 0.042; // seconds between successive slats opening
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const blindsLayer = document.querySelector('[data-blinds]');
const cords = [...document.querySelectorAll('[data-cord]')];

const slats = [];
for (let index = 0; index < SLAT_COUNT; index++) {
  const wrap = document.createElement('div');
  wrap.className = 'slat-wrap';
  const slat = document.createElement('div');
  slat.className = 'slat';
  wrap.appendChild(slat);
  blindsLayer.appendChild(wrap);
  slats.push(slat);
}

let activeIndex = 0;
let busy = false;

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  triggerLabel.textContent = activeIndex === 0 ? 'Draw Blinds' : 'Return to Evening';
}

function runBlinds() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const closeEnd = CLOSE_DURATION + CLOSE_STAGGER * (SLAT_COUNT - 1);
  const openStart = closeEnd + 0.04;

  blindsLayer.style.visibility = 'visible';
  gsap.set(slats, { rotateX: -88, scaleY: 0.12, autoAlpha: 0 });
  gsap.set(cords, { autoAlpha: 0 });

  const timeline = gsap.timeline({
    onComplete() {
      blindsLayer.style.visibility = 'hidden';
      busy = false;
    },
  });

  timeline
    .to(cords, { autoAlpha: 1, duration: 0.18, ease: 'power1.out' }, 0)
    .to(slats, {
      rotateX: 0,
      scaleY: 1.04,
      autoAlpha: 1,
      duration: CLOSE_DURATION,
      stagger: CLOSE_STAGGER,
      ease: 'power2.inOut',
    }, 0)
    .call(() => swapView(nextIndex), null, closeEnd + 0.02)
    .to(slats, {
      rotateX: 88,
      scaleY: 0.12,
      autoAlpha: 0,
      duration: OPEN_DURATION,
      stagger: OPEN_STAGGER,
      ease: 'power2.inOut',
    }, openStart)
    .to(cords, {
      autoAlpha: 0,
      duration: 0.24,
      ease: 'power1.in',
    }, openStart + OPEN_STAGGER * (SLAT_COUNT - 2));
}

trigger.addEventListener('click', runBlinds);
