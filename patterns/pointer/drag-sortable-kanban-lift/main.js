/**
 * Sortable list with a lifted card. Cards live in absolutely-positioned slots; a press
 * lifts the card (scale, tilt, deep shadow) and it then chases the pointer on a lerp. The
 * moment the pointer crosses a slot boundary the logical order re-sorts and gsap tweens the
 * neighbours to their new slots, which is what reads as the queue parting. Release drops the
 * card into its slot with a small back-ease.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CARD_H = 66; // card height, px — keep in step with the CSS
const GAP = 14; // gap between slots, px
const FOLLOW = 0.38; // how quickly the lifted card chases the pointer
const LIFT_SCALE = 1.035; // scale while lifted
const LIFT_TILT = 0.8; // degrees of tilt while lifted
const SETTLE = 0.34; // seconds for neighbours to part or close
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const list = document.querySelector('[data-list]');
const cards = Array.from(list.querySelectorAll('.card'));

const PITCH = CARD_H + GAP;
let order = cards.slice();

const slot = (index) => index * PITCH;

function layout() {
  list.style.height = `${order.length * PITCH - GAP}px`;
  order.forEach((card, index) => gsap.set(card, { y: slot(index) }));
}
layout();

let drag = null; // { card, top0, ty, y, lifted }

function beginDrag(card, event) {
  if (drag) return;
  card.setPointerCapture(event.pointerId);
  drag = { card, top0: event.clientY, ty: 0, y: 0, lifted: false };
}

function lift() {
  drag.lifted = true;
  drag.card.classList.add('lift');
  gsap.to(drag.card, { scale: LIFT_SCALE, rotation: LIFT_TILT, duration: 0.25, ease: 'power2.out' });
  gsap.set(drag.card, { zIndex: 40 });
}

function moveItem(from, to) {
  const [card] = order.splice(from, 1);
  order.splice(to, 0, card);
  order.forEach((other) => {
    if (other !== drag.card) {
      gsap.to(other, { y: slot(order.indexOf(other)), duration: SETTLE, ease: 'power3.out' });
    }
  });
}

cards.forEach((card) => {
  card.addEventListener('pointerdown', (event) => beginDrag(card, event));

  card.addEventListener('pointermove', (event) => {
    if (!drag || drag.card !== card) return;
    if (!drag.lifted && Math.abs(event.clientY - drag.top0) > 3) lift();
    if (!drag.lifted) return;
    const top = list.getBoundingClientRect().top;
    const pointerY = event.clientY - top;
    drag.ty = pointerY - CARD_H / 2;
    const index = Math.max(0, Math.min(order.length - 1, Math.round((pointerY - CARD_H / 2) / PITCH)));
    if (index !== order.indexOf(card)) moveItem(order.indexOf(card), index);
  });

  const endDrag = () => {
    if (!drag || drag.card !== card) return;
    drag = null;
    card.classList.remove('lift');
    gsap.to(card, {
      y: slot(order.indexOf(card)),
      scale: 1,
      rotation: 0,
      duration: SETTLE + 0.1,
      ease: 'back.out(1.3)',
      onComplete: () => gsap.set(card, { zIndex: 'auto' }),
    });
  };
  card.addEventListener('pointerup', endDrag);
  card.addEventListener('pointercancel', endDrag);
});

function frame() {
  if (drag && drag.lifted) {
    drag.y += (drag.ty - drag.y) * FOLLOW;
    gsap.set(drag.card, { y: drag.y });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
