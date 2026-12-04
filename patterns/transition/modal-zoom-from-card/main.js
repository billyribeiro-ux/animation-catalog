/**
 * Shared-element card zoom. Clicking a grid card reads its exact bounding box and flies the
 * modal shell from that rectangle to a centred dialog position — translate and scale from the
 * card's centre and size, a radius easing from card to dialog corners — while the backdrop
 * dims and the clicked card recedes. The dialog's copy arrives once the shell is nearly home,
 * and the hero image keeps a slow drift so the open dialog never sits perfectly still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLY = 1.35;      // seconds the shell spends travelling from card to dialog
const CONTENT_IN = 0.55; // seconds for the dialog copy to arrive
const RETURN_FLY = 0.85; // seconds to fly the shell back into its card
const DRIFT_PX = 22;   // ambient pan of the dialog image once open
// ---------------------------------------------------------------------------------------------

const backdrop = document.querySelector('[data-backdrop]');
const modal = document.querySelector('[data-modal]');
const heroImg = document.querySelector('[data-m-img]');
const titleEl = document.querySelector('[data-m-title]');
const editionEl = document.querySelector('[data-m-edition]');
const descEl = document.querySelector('[data-m-desc]');
const priceEl = document.querySelector('[data-m-price]');
const body = document.querySelector('[data-m-body]');

let current = null;
let ken = null;

function flight(card) {
  const r = card.getBoundingClientRect();
  const mw = modal.offsetWidth;
  const mh = modal.offsetHeight;
  return {
    x: r.left + r.width / 2 - window.innerWidth / 2,
    y: r.top + r.height / 2 - window.innerHeight / 2,
    sx: r.width / mw,
    sy: r.height / mh,
  };
}

function fill(card) {
  heroImg.src = card.querySelector('img').src;
  heroImg.alt = card.dataset.title;
  titleEl.textContent = card.dataset.title;
  editionEl.textContent = card.dataset.meta;
  descEl.textContent = card.dataset.desc;
  priceEl.textContent = card.dataset.price;
}

function open(card) {
  if (current) return;
  current = card;
  fill(card);
  const f = flight(card);
  gsap.set(modal, { autoAlpha: 1, x: f.x, y: f.y, scaleX: f.sx, scaleY: f.sy, borderRadius: 12 });
  gsap.set(body, { autoAlpha: 0, y: 18 });
  gsap.set(heroImg, { x: 0, scale: 1 });
  gsap
    .timeline()
    .to(backdrop, { autoAlpha: 1, duration: 0.55, ease: 'power1.out' }, 0)
    .to(card, { opacity: 0.3, duration: 0.55, ease: 'power1.out' }, 0)
    .to(modal, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 16, duration: FLY, ease: 'power3.inOut' }, 0.05)
    .to(body, { autoAlpha: 1, y: 0, duration: CONTENT_IN, ease: 'power2.out' }, FLY * 0.6);
  ken = gsap.to(heroImg, { x: DRIFT_PX, scale: 1.06, duration: 4.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}

function close() {
  const card = current;
  if (!card) return;
  current = null;
  if (ken) ken.kill();
  const f = flight(card);
  gsap.to(body, { autoAlpha: 0, y: 12, duration: 0.24, ease: 'power1.in' });
  gsap.to(backdrop, { autoAlpha: 0, duration: 0.6, ease: 'power1.inOut' });
  gsap.to(card, { opacity: 1, duration: 0.5 });
  gsap.to(modal, {
    x: f.x,
    y: f.y,
    scaleX: f.sx,
    scaleY: f.sy,
    borderRadius: 12,
    duration: RETURN_FLY,
    ease: 'power3.inOut',
    onComplete: () => gsap.set(modal, { autoAlpha: 0 }),
  });
}

document.querySelectorAll('[data-card]').forEach((card) => card.addEventListener('click', () => open(card)));
document.querySelector('[data-close]').addEventListener('click', close);
backdrop.addEventListener('click', close);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') close();
});
