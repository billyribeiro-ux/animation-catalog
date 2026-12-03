/**
 * Isometric Card Carousel.
 *
 * Five tilted isometric cards glide smoothly along a diagonal rail on scroll.
 * A Gaussian focus bell lifts whichever card passes through the center focal point,
 * increasing its elevation, scale, contrast, and shadow depth while neighbors recede.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the rail glide lags behind scroll
const STEP_X = 225; // horizontal spacing in px between adjacent cards on the diagonal rail
const STEP_Y = 96; // vertical spacing in px between adjacent cards on the diagonal rail
const FOCUS_LIFT = 58; // upward px lift applied to the card centered in focus
const ISO_ROT_X = 44; // isometric pitch in degrees
const ISO_ROT_Z = -26; // isometric yaw in degrees
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const dots = [...document.querySelectorAll('[data-dots] .dot')];
const activeNumEl = document.querySelector('[data-active-num]');
const focusIndexEl = document.querySelector('[data-focus-index]');
const focusTitleEl = document.querySelector('[data-focus-title]');
const focusDescEl = document.querySelector('[data-focus-desc]');

function renderCarousel(progress) {
  const active = progress * (cards.length - 1);
  const nearest = Math.round(active);

  cards.forEach((card, i) => {
    const dist = i - active;
    const focus = Math.exp(-(dist * dist) * 1.45);
    const x = dist * STEP_X;
    const y = dist * STEP_Y - focus * FOCUS_LIFT;
    const scale = 0.84 + focus * 0.22;
    const opacity = 0.44 + focus * 0.56;
    const rotX = ISO_ROT_X - focus * 10;
    const rotZ = ISO_ROT_Z + focus * 6;
    const shadowBlur = Math.round(14 + focus * 36);
    const shadowY = Math.round(10 + focus * 28);
    const shadowAlpha = (0.1 + focus * 0.16).toFixed(2);

    card.style.zIndex = String(Math.round(100 - Math.abs(dist) * 12));
    card.style.boxShadow = `0 ${shadowY}px ${shadowBlur}px rgba(19, 23, 34, ${shadowAlpha})`;
    card.classList.toggle('focused', i === nearest);

    gsap.set(card, {
      x,
      y,
      scale,
      opacity,
      rotationX: rotX,
      rotationZ: rotZ,
    });
  });

  const num = String(nearest + 1).padStart(2, '0');
  activeNumEl.textContent = `${num} / 0${cards.length}`;
  focusIndexEl.textContent = num;
  focusTitleEl.textContent = cards[nearest].dataset.title;
  focusDescEl.textContent = cards[nearest].dataset.desc;
  dots.forEach((dot, i) => dot.classList.toggle('active', i === nearest));
}

const state = { progress: 0 };
renderCarousel(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => renderCarousel(state.progress),
});
