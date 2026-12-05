/**
 * Swipe-to-reply. Dragging a message left rubber-bands the bubble, and past a threshold a
 * reply composer springs up carrying a quoted snapshot of that message. Releasing past the
 * threshold keeps reply mode; releasing before it springs the bubble back and closes it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ARM_AT = -54; // px of leftward drag where reply mode arms
const FOLLOW = 0.6; // how much of the drag the bubble follows
const DRAG_MIN = -150; // rubber-band limit, px
const DRAG_MAX = 26; // rightward slack, px
const SPRING = 'elastic.out(1.05, 0.62)'; // ease for the bubble springing home
const OPEN_EASE = 'back.out(1.4)'; // ease for the quote bar springing up
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('.swipe-slot');
const bubble = slot.querySelector('.msg.swipeable');
const glyph = slot.querySelector('.reply-glyph');
const quotebar = document.querySelector('[data-quotebar]');
const quoteText = document.querySelector('[data-quote-text]');
const quoteName = document.querySelector('[data-quote-name]');
const field = document.querySelector('[data-field]');
const cancel = document.querySelector('[data-cancel]');

const QUOTE_H = quotebar.firstElementChild.offsetHeight + 10;
let armed = false;
let dragging = false;
let startX = 0;

function openReply() {
  quoteText.textContent = bubble.dataset.text;
  quoteName.textContent = bubble.dataset.name;
  field.textContent = `Reply to ${bubble.dataset.name.split(' ')[0]}…`;
  gsap.to(quotebar, { height: QUOTE_H, autoAlpha: 1, duration: 0.5, ease: OPEN_EASE, overwrite: 'auto' });
}

function closeReply() {
  field.textContent = 'Message';
  gsap.to(quotebar, { height: 0, autoAlpha: 0, duration: 0.34, ease: 'power3.in', overwrite: 'auto' });
}

bubble.addEventListener('pointerdown', (event) => {
  dragging = true;
  armed = false;
  startX = event.clientX;
  gsap.killTweensOf(bubble);
  bubble.setPointerCapture(event.pointerId);
});

bubble.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = Math.min(0, event.clientX - startX);
  const x = gsap.utils.clamp(DRAG_MIN, DRAG_MAX, dx * FOLLOW);
  gsap.set(bubble, { x });
  const progress = gsap.utils.clamp(0, 1, -x / 64);
  gsap.set(glyph, { opacity: progress, scale: 0.5 + 0.5 * progress, rotation: -10 * progress });
  const shouldArm = x <= ARM_AT;
  if (shouldArm !== armed) {
    armed = shouldArm;
    if (armed) openReply();
    else closeReply();
  }
});

function release() {
  if (!dragging) return;
  dragging = false;
  gsap.to(bubble, { x: 0, duration: 0.55, ease: SPRING });
  gsap.to(glyph, { opacity: 0, scale: 0.5, duration: 0.25, overwrite: 'auto' });
}

bubble.addEventListener('pointerup', release);
bubble.addEventListener('pointercancel', release);
cancel.addEventListener('click', closeReply);
