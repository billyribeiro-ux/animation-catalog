/**
 * Modal expanding from a circular clip-path originating at the trigger button.
 *
 * On click, the trigger's viewport center is measured and the maximum radius needed to reach
 * the farthest corner of the screen is computed with Math.hypot. GSAP drives that radius smoothly
 * outward on open and back into the trigger on close.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 2.2; // seconds for the circle clip-path to cover the viewport
const CLOSE_DURATION = 1.1; // seconds to contract back into the trigger button
const EASE = 'power2.inOut';
const CONTENT_STAGGER = 0.08; // seconds between inner modal items rising
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-circle-trigger]');
const modal = document.querySelector('[data-circle-modal]');
const closeBtn = document.querySelector('[data-circle-close]');
const revealItems = [...document.querySelectorAll('[data-reveal-item]')];

let isOpen = false;
let activeTl = null;
const clip = { radius: 0, cx: 0, cy: 0 };

function computeOrigin() {
  const rect = trigger.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const startR = Math.min(rect.width, rect.height) * 0.35;
  const maxX = Math.max(cx, window.innerWidth - cx);
  const maxY = Math.max(cy, window.innerHeight - cy);
  const maxR = Math.hypot(maxX, maxY) + 12;
  return { cx, cy, startR, maxR };
}

function applyClip() {
  modal.style.clipPath = `circle(${clip.radius.toFixed(1)}px at ${clip.cx.toFixed(1)}px ${clip.cy.toFixed(1)}px)`;
}

function openModal() {
  if (isOpen) return;
  isOpen = true;
  if (activeTl) activeTl.kill();

  const { cx, cy, startR, maxR } = computeOrigin();
  clip.cx = cx;
  clip.cy = cy;
  clip.radius = startR;
  applyClip();

  modal.classList.add('is-open');
  gsap.set(modal, { visibility: 'visible' });
  gsap.set(revealItems, { opacity: 0.25, y: 18 });

  const tl = gsap.timeline();
  tl.to(
    clip,
    {
      radius: maxR,
      duration: OPEN_DURATION,
      ease: EASE,
      onUpdate: applyClip,
    },
    0
  ).to(
    revealItems,
    {
      opacity: 1,
      y: 0,
      duration: OPEN_DURATION * 0.45,
      stagger: CONTENT_STAGGER,
      ease: 'power2.out',
    },
    0.16
  );

  activeTl = tl;
}

function closeModal() {
  if (!isOpen) return;
  isOpen = false;
  if (activeTl) activeTl.kill();

  const { cx, cy, startR } = computeOrigin();
  clip.cx = cx;
  clip.cy = cy;

  const tl = gsap.timeline({
    onComplete() {
      modal.classList.remove('is-open');
      gsap.set(modal, { visibility: 'hidden' });
    },
  });

  tl.to(
    revealItems,
    {
      opacity: 0,
      y: 10,
      duration: CLOSE_DURATION * 0.4,
      ease: 'power2.in',
    },
    0
  ).to(
    clip,
    {
      radius: startR * 0.4,
      duration: CLOSE_DURATION,
      ease: EASE,
      onUpdate: applyClip,
    },
    0.05
  );

  activeTl = tl;
}

trigger.addEventListener('click', openModal);
closeBtn.addEventListener('click', closeModal);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) closeModal();
});
window.addEventListener('resize', () => {
  if (!isOpen) return;
  const { cx, cy, maxR } = computeOrigin();
  clip.cx = cx;
  clip.cy = cy;
  clip.radius = maxR;
  applyClip();
});
