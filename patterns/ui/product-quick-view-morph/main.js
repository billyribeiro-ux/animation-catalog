/**
 * Product quick-view morph.
 *
 * Clicking "Quick View" captures the clicked card's bounds and image geometry with GSAP Flip,
 * reparents the card's image into the centered quick-view dialog, and expands both the dialog
 * shell and the shared image out of the card's exact footprint before staggering in the details.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.4; // seconds for the card shell and shared image to expand into the dialog
const DETAIL_STAGGER = 0.08; // seconds between detail blocks revealing inside the dialog
const BACKDROP_DURATION = 0.75; // seconds for the blurred backdrop scrim to fade in
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const CATALOG = [
  {
    title: 'Alvar 01',
    kicker: 'Smoked Quartz · 47 mm',
    price: '$245',
    desc: 'Low-profile rectangular silhouette cut from 8 mm cured acetate with brushed titanium core wire and UV400 mineral lenses.',
  },
  {
    title: 'Soren 04',
    kicker: 'Cobalt Tortoise · 49 mm',
    price: '$275',
    desc: 'Sculpted keyhole bridge paired with five-barrel stainless hinges, beveled brow line, and polarized anti-reflective lenses.',
  },
  {
    title: 'Linnea 02',
    kicker: 'Warm Amber · 46 mm',
    price: '$260',
    desc: 'Softly rounded panto frame tumbled in beechwood chips for seventy-two hours to achieve a luminous satin sheen.',
  },
  {
    title: 'Mika 09',
    kicker: 'Obsidian Slate · 50 mm',
    price: '$290',
    desc: 'Architectural wide-temple frame engineered for balanced weight distribution and crisp peripheral clarity.',
  },
];

const cards = [...document.querySelectorAll('.card')];
const backdrop = document.querySelector('[data-backdrop]');
const flight = document.querySelector('[data-flight]');
const modal = document.querySelector('[data-modal]');
const modalSlot = document.querySelector('[data-modal-slot]');
const details = [...document.querySelectorAll('[data-detail]')];
const titleEl = document.querySelector('[data-qv-title]');
const kickerEl = document.querySelector('[data-qv-kicker]');
const priceEl = document.querySelector('[data-qv-price]');
const descEl = document.querySelector('[data-qv-desc]');
const closeBtn = document.querySelector('[data-qv-close]');

let activeCard = null;
let activeMedia = null;
let activeSlot = null;
let busy = false;

function openQuickView(card) {
  if (busy || activeCard) return;
  busy = true;

  const product = CATALOG[Number(card.dataset.product)];
  titleEl.textContent = product.title;
  kickerEl.textContent = product.kicker;
  priceEl.textContent = product.price;
  descEl.textContent = product.desc;

  activeCard = card;
  activeSlot = card.querySelector('[data-slot]');
  activeMedia = card.querySelector('[data-media]');

  // Capture the card's exact bounding box and the media's starting Flip state.
  const cardRect = card.getBoundingClientRect();
  const mediaState = Flip.getState(activeMedia);

  // Measure the modal and its media slot at their natural centered layout.
  gsap.set(modal, { clearProps: 'transform,width,height', autoAlpha: 1 });
  modal.classList.add('is-open');
  backdrop.classList.add('is-open');
  const modalRect = modal.getBoundingClientRect();
  const slotRect = modalSlot.getBoundingClientRect();

  // Place the shared image into the unclipped fixed flight layer positioned at the modal slot's
  // destination rect, so Flip.from morphs it smoothly with zero ancestor transform conflict.
  flight.appendChild(activeMedia);
  gsap.set(activeMedia, {
    position: 'fixed',
    left: slotRect.left,
    top: slotRect.top,
    width: slotRect.width,
    height: slotRect.height,
    borderRadius: '20px 0 0 20px',
  });
  gsap.set(details, { opacity: 0, y: 16 });

  const dx = cardRect.left + cardRect.width / 2 - (modalRect.left + modalRect.width / 2);
  const dy = cardRect.top + cardRect.height / 2 - (modalRect.top + modalRect.height / 2);

  gsap.to(backdrop, { autoAlpha: 1, duration: BACKDROP_DURATION, ease: 'power2.out' });

  gsap.fromTo(
    modal,
    {
      x: dx,
      y: dy,
      width: cardRect.width,
      height: cardRect.height,
      borderRadius: 14,
    },
    {
      x: 0,
      y: 0,
      width: modalRect.width,
      height: modalRect.height,
      borderRadius: 20,
      duration: MORPH_DURATION,
      ease: EASE,
      onComplete() {
        gsap.set(modal, { clearProps: 'width,height,transform' });
        gsap.set(activeMedia, { clearProps: 'all' });
        modalSlot.appendChild(activeMedia);
        busy = false;
      },
    }
  );

  Flip.from(mediaState, {
    duration: MORPH_DURATION,
    ease: EASE,
    scale: false,
  });

  gsap.to(details, {
    opacity: 1,
    y: 0,
    duration: 0.55,
    stagger: DETAIL_STAGGER,
    delay: MORPH_DURATION * 0.65,
    ease: 'power2.out',
  });
}

function closeQuickView() {
  if (busy || !activeCard) return;
  busy = true;

  const mediaState = Flip.getState(activeMedia);
  const cardRect = activeCard.getBoundingClientRect();
  const modalRect = modal.getBoundingClientRect();
  const slotRect = activeSlot.getBoundingClientRect();
  const dx = cardRect.left + cardRect.width / 2 - (modalRect.left + modalRect.width / 2);
  const dy = cardRect.top + cardRect.height / 2 - (modalRect.top + modalRect.height / 2);

  flight.appendChild(activeMedia);
  gsap.set(activeMedia, {
    position: 'fixed',
    left: slotRect.left,
    top: slotRect.top,
    width: slotRect.width,
    height: slotRect.height,
    borderRadius: '10px',
  });

  gsap.to(details, { opacity: 0, y: 10, duration: 0.25, ease: 'power2.in' });
  gsap.to(backdrop, { autoAlpha: 0, duration: 0.45, ease: 'power2.inOut' });

  gsap.to(modal, {
    x: dx,
    y: dy,
    width: cardRect.width,
    height: cardRect.height,
    autoAlpha: 0,
    duration: 0.65,
    ease: EASE,
    onComplete() {
      modal.classList.remove('is-open');
      backdrop.classList.remove('is-open');
      gsap.set(modal, { clearProps: 'x,y,width,height' });
      gsap.set(activeMedia, { clearProps: 'all' });
      activeSlot.appendChild(activeMedia);
      activeCard = null;
      activeMedia = null;
      activeSlot = null;
      busy = false;
    },
  });

  Flip.from(mediaState, {
    duration: 0.65,
    ease: EASE,
    scale: false,
  });
}

cards.forEach((card) => {
  card.querySelector('[data-qv-open]').addEventListener('click', () => openQuickView(card));
});
closeBtn.addEventListener('click', closeQuickView);
backdrop.addEventListener('click', closeQuickView);
