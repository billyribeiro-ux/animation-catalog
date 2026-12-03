/**
 * Modal opening with a blurred, dimmed backdrop.
 *
 * Opening the dialog animates a darkened backdrop blur scrim alongside a subtle recession and
 * Gaussian blur on the underlying gallery page, pulling the modal card cleanly into focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the full open choreography
const BLUR_PX = 12; // Gaussian blur radius on the receding page
const DIM_OPACITY = 0.82; // opacity of the backdrop dim scrim
const BG_SCALE = 0.955; // subtle depth recession of the background page
const MODAL_OFFSET_Y = 72; // vertical travel in px as the dialog rises in
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const pageShell = document.querySelector('[data-page-shell]');
const modalLayer = document.querySelector('[data-modal-layer]');
const backdrop = document.querySelector('[data-modal-backdrop]');
const modalCard = document.querySelector('[data-modal-card]');
const modalItems = [...document.querySelectorAll('[data-modal-item]')];
const openBtn = document.querySelector('[data-open-modal]');
const closeBtn = document.querySelector('[data-close-modal]');

let isOpen = false;
let activeTl = null;
const blurState = { amount: 0 };

gsap.set(modalCard, { opacity: 0, scale: 0.86, y: MODAL_OFFSET_Y });
gsap.set(modalItems, { opacity: 0, y: 14 });

function applyBlur() {
  const b = blurState.amount;
  const dim = 1 - (b / BLUR_PX) * 0.44;
  pageShell.style.filter = b > 0.05 ? `blur(${b.toFixed(1)}px) brightness(${dim.toFixed(2)})` : 'none';
}

function openModal() {
  if (isOpen) return;
  isOpen = true;
  if (activeTl) activeTl.kill();

  modalLayer.classList.add('is-open');
  gsap.set(modalLayer, { visibility: 'visible' });

  const tl = gsap.timeline();
  tl.to(
    blurState,
    {
      amount: BLUR_PX,
      duration: DURATION * 0.72,
      ease: EASE,
      onUpdate: applyBlur,
    },
    0
  )
    .to(
      backdrop,
      {
        opacity: DIM_OPACITY,
        duration: DURATION * 0.72,
        ease: EASE,
      },
      0
    )
    .to(
      pageShell,
      {
        scale: BG_SCALE,
        duration: DURATION * 0.72,
        ease: EASE,
      },
      0
    )
    .to(
      modalCard,
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: DURATION * 0.68,
        ease: 'sine.out',
      },
      DURATION * 0.3
    )
    .to(
      modalItems,
      {
        opacity: 1,
        y: 0,
        duration: DURATION * 0.42,
        stagger: 0.08,
        ease: 'power2.out',
      },
      DURATION * 0.48
    );

  activeTl = tl;
}

function closeModal() {
  if (!isOpen) return;
  isOpen = false;
  if (activeTl) activeTl.kill();

  const tl = gsap.timeline({
    onComplete() {
      modalLayer.classList.remove('is-open');
      gsap.set(modalLayer, { visibility: 'hidden' });
      pageShell.style.filter = 'none';
    },
  });

  tl.to(
    modalCard,
    {
      opacity: 0,
      scale: 0.93,
      y: MODAL_OFFSET_Y * 0.7,
      duration: DURATION * 0.45,
      ease: 'power2.in',
    },
    0
  )
    .to(
      blurState,
      {
        amount: 0,
        duration: DURATION * 0.55,
        ease: EASE,
        onUpdate: applyBlur,
      },
      0.06
    )
    .to(
      backdrop,
      {
        opacity: 0,
        duration: DURATION * 0.55,
        ease: EASE,
      },
      0.06
    )
    .to(
      pageShell,
      {
        scale: 1,
        duration: DURATION * 0.55,
        ease: EASE,
      },
      0.06
    );

  activeTl = tl;
}

openBtn.addEventListener('click', openModal);
closeBtn.addEventListener('click', closeModal);
backdrop.addEventListener('click', closeModal);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) closeModal();
});
