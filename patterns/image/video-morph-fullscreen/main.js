/**
 * Video Morph Fullscreen: clicking the preview card captures its layout state with GSAP Flip,
 * toggles a fixed fullscreen class, and smoothly morphs the video into full-viewport playback.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.05; // seconds for the card-to-fullscreen Flip morph
const EASE = 'power3.inOut'; // easing curve for the layout transition
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-morph-card]');
const video = document.querySelector('[data-video]');
const closeBtn = document.querySelector('[data-close]');
const pill = document.querySelector('[data-pill]');

let isOpen = false;

function toggle(open) {
  if (open === isOpen) return;
  const state = Flip.getState(card);
  isOpen = open;
  card.classList.toggle('is-fullscreen', isOpen);
  pill.textContent = isOpen ? 'Fullscreen Screening' : 'Click to Expand';

  if (isOpen) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
  });

  gsap.to(closeBtn, {
    autoAlpha: isOpen ? 1 : 0,
    duration: 0.35,
    delay: isOpen ? 0.35 : 0,
  });
}

card.addEventListener('click', (event) => {
  if (event.target === closeBtn) return;
  toggle(!isOpen);
});

closeBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  toggle(false);
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) toggle(false);
});
