/**
 * Swipe deck with decision stamps. The top card follows a sideways drag with a tilt, a LIKE
 * or NOPE stamp fades and scales in past a small threshold, and the next card rises as the
 * drag deepens. Releasing past the decide threshold flies the card off and recycles it to
 * the back of the deck; releasing early springs everything back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 0.055; // degrees of tilt per px of sideways drag
const DECIDE_AT = 110; // px of sideways drag that counts as a decision
const STAMP_ON = 36; // px of drag where the stamp starts to show
const STAMP_FULL = 146; // px of drag where the stamp is fully stamped
const RISE = 260; // px of drag over which the next card rises
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const countEl = document.querySelector('[data-count]');
const clamp = gsap.utils.clamp;
const order = [...deck.querySelectorAll('.cast-card')];
const TOTAL_WAITING = 24;
let reviewed = 0;
let drag = null;

const stackFor = (i) => ({
  x: (i % 2 ? 1 : -1) * i * 3,
  y: i * 14,
  scale: 1 - i * 0.05,
  rotation: (i % 2 ? 1 : -1) * i * 1.6,
});

function stack(animate) {
  order.forEach((card, i) => {
    card.style.zIndex = 40 - i;
    card.style.pointerEvents = i === 0 ? 'auto' : 'none';
    const to = stackFor(i);
    if (animate && i < 3) gsap.to(card, { ...to, duration: 0.45, ease: 'power3.out' });
    else gsap.set(card, to);
  });
}

function stampsOf(card) {
  return { like: card.querySelector('.like'), nope: card.querySelector('.nope') };
}

function showStamps(card, dx) {
  const p = clamp(0, 1, (Math.abs(dx) - STAMP_ON) / (STAMP_FULL - STAMP_ON));
  const { like, nope } = stampsOf(card);
  gsap.set(like, { opacity: dx > 0 ? p : 0, scale: 0.85 + 0.18 * p });
  gsap.set(nope, { opacity: dx < 0 ? p : 0, scale: 0.85 + 0.18 * p });
}

deck.addEventListener('pointerdown', (event) => {
  const card = order[0];
  if (!card.contains(event.target) || drag) return;
  deck.setPointerCapture(event.pointerId);
  drag = { card, x0: event.clientX, y0: event.clientY, dx: 0 };
  card.classList.add('is-drag');
});

deck.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const { card } = drag;
  drag.dx = event.clientX - drag.x0;
  const dy = event.clientY - drag.y0;
  gsap.set(card, { x: drag.dx, y: dy * 0.25, rotation: drag.dx * TILT });
  showStamps(card, drag.dx);
  const rise = clamp(0, 1, Math.abs(drag.dx) / RISE);
  const second = order[1];
  if (second) {
    const base = stackFor(1);
    gsap.set(second, {
      y: base.y * (1 - rise),
      scale: base.scale + (1 - base.scale) * rise,
      rotation: base.rotation * (1 - rise),
    });
  }
});

function decide(card, dir) {
  reviewed += 1;
  countEl.textContent =
    'Reviewed ' + String(reviewed).padStart(2, '0') + ' · ' + (TOTAL_WAITING - reviewed) + ' waiting';
  gsap.to(card, {
    x: dir * window.innerWidth * 0.7,
    rotation: dir * 24,
    duration: 0.55,
    ease: 'power2.in',
    onComplete() {
      order.push(order.shift());
      gsap.set(card, { x: 0, rotation: 0 });
      showStamps(card, 0);
      stack(true);
    },
  });
}

deck.addEventListener('pointerup', () => {
  if (!drag) return;
  const { card, dx } = drag;
  drag = null;
  card.classList.remove('is-drag');
  if (Math.abs(dx) > DECIDE_AT) {
    decide(card, Math.sign(dx));
  } else {
    gsap.to(card, { x: 0, y: 0, rotation: 0, duration: 0.65, ease: 'elastic.out(1, 0.62)' });
    gsap.to(stampsOf(card), { opacity: 0, duration: 0.25 });
    const second = order[1];
    if (second) gsap.to(second, { ...stackFor(1), duration: 0.5, ease: 'power3.out' });
  }
});
deck.addEventListener('pointercancel', () => {
  if (!drag) return;
  const { card } = drag;
  drag = null;
  card.classList.remove('is-drag');
  gsap.to(card, { x: 0, y: 0, rotation: 0, duration: 0.5, ease: 'power2.out' });
  gsap.to(stampsOf(card), { opacity: 0, duration: 0.2 });
});

stack(false);
