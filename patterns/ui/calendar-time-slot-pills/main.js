/**
 * Booking time-slot pills. Tapping a pill floods it with the accent fill while the previous
 * pick drains away, the header readout flips to the chosen window, and a dark confirm bar
 * slides up into the card footer. One click handler drives the whole flow.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 0.55; // seconds for the accent fill to sweep across a pill
const CONFIRM_DELAY = 0.3; // seconds before the confirm bar starts sliding in
const CONFIRM_DURATION = 1.8; // seconds the confirm bar takes to slide up
const CONFIRM_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const slots = gsap.utils.toArray('.slot');
const readout = document.querySelector('[data-readout]');
const confirmBar = document.querySelector('[data-confirm]');
const confirmTime = document.querySelector('[data-confirm-time]');
const arrow = document.querySelector('[data-arrow]');

gsap.set(confirmBar, { autoAlpha: 0, y: 34 });

let selected = -1;

function flipText(el, text) {
  el.textContent = text;
  gsap.fromTo(el, { yPercent: 95, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out' });
}

slots.forEach((slot, index) => {
  slot.addEventListener('click', () => {
    if (index === selected) return;
    const previous = selected;
    selected = index;

    slots.forEach((el, i) => el.classList.toggle('is-selected', i === index));
    gsap.to(slot.querySelector('.fill'), { scaleX: 1, duration: FILL_DURATION, ease: 'power3.out' });
    if (previous > -1) {
      gsap.to(slots[previous].querySelector('.fill'), {
        scaleX: 0,
        duration: FILL_DURATION * 0.9,
        ease: 'power2.inOut',
      });
    }

    flipText(readout, slot.dataset.label);
    flipText(confirmTime, slot.dataset.label);

    gsap.to(confirmBar, {
      autoAlpha: 1,
      y: 0,
      duration: CONFIRM_DURATION,
      ease: CONFIRM_EASE,
      delay: CONFIRM_DELAY,
      overwrite: 'auto',
    });
    gsap.fromTo(
      arrow,
      { x: 0 },
      {
        x: 6,
        duration: 0.34,
        repeat: 3,
        yoyo: true,
        ease: 'power1.inOut',
        delay: CONFIRM_DELAY + CONFIRM_DURATION - 0.5,
        overwrite: 'auto',
      }
    );
  });
});
