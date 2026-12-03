/**
 * Modal scale & backdrop dim/blur: scales the dialog card up from a slightly recessed
 * origin while dimming and frost-blurring the backdrop and gently receding the page shell.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // seconds for the modal scale and backdrop transition
const BLUR_MAX = 18; // px of backdrop blur when fully open
const START_SCALE = 0.82; // initial scale of the modal card before expanding
const PAGE_SCALE = 0.965; // subtle scale-back applied to the background page
const EASE = 'power2.inOut'; // smooth curve keeping the transition clearly visible mid-flight
// ---------------------------------------------------------------------------------------------

const pageShell = document.querySelector('[data-page-shell]');
const modalLayer = document.querySelector('[data-modal-layer]');
const backdrop = document.querySelector('[data-backdrop]');
const modalCard = document.querySelector('[data-modal-card]');
const modalItems = [...document.querySelectorAll('[data-modal-item]')];
const openBtn = document.querySelector('[data-open-modal]');
const closeBtns = [...document.querySelectorAll('[data-close-modal]')];

const blurState = { px: 0 };
let open = false;

gsap.set(modalLayer, { autoAlpha: 0 });
gsap.set(modalCard, { scale: START_SCALE, y: 34, opacity: 0 });
gsap.set(modalItems, { opacity: 0, y: 16 });

const tl = gsap.timeline({
  paused: true,
  onStart() {
    modalLayer.classList.add('is-open');
    modalLayer.setAttribute('aria-hidden', 'false');
  },
  onReverseComplete() {
    modalLayer.classList.remove('is-open');
    modalLayer.setAttribute('aria-hidden', 'true');
  },
});

tl.set(modalLayer, { autoAlpha: 1 }, 0)
  .to(
    blurState,
    {
      px: BLUR_MAX,
      duration: DURATION * 0.92,
      ease: EASE,
      onUpdate() {
        const value = `blur(${blurState.px.toFixed(1)}px)`;
        backdrop.style.backdropFilter = value;
        backdrop.style.webkitBackdropFilter = value;
      },
    },
    0
  )
  .to(backdrop, { opacity: 1, duration: DURATION * 0.92, ease: EASE }, 0)
  .to(pageShell, { scale: PAGE_SCALE, duration: DURATION * 0.95, ease: EASE }, 0)
  .to(
    modalCard,
    {
      scale: 1,
      y: 0,
      opacity: 1,
      duration: DURATION,
      ease: EASE,
    },
    0.05
  )
  .to(
    modalItems,
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.1,
      ease: 'power2.out',
    },
    DURATION * 0.42
  );

function openModal() {
  open = true;
  tl.play();
}

function closeModal() {
  if (!open) return;
  open = false;
  tl.reverse();
}

openBtn.addEventListener('click', openModal);
backdrop.addEventListener('click', closeModal);
closeBtns.forEach((btn) => btn.addEventListener('click', closeModal));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeModal();
});
