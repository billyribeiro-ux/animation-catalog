/**
 * Plan radio cards with a gliding selection ring.
 *
 * One shared ring (a rounded accent border with a soft glow) lives over the card grid and is
 * scaled and translated onto whichever plan is chosen, gliding across the gap with a long
 * ease-in-out so the move reads as one gesture. The chosen card's corner checkmark pops in
 * with a back ease while the others fold away, the card lifts, and the billed summary rolls
 * to the new price.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_DURATION = 1.15; // seconds the ring takes to glide between cards
const RING_EASE = 'power3.inOut';
const LIFT = -6; // px the chosen card rises
const PLANS = { starter: 12, pro: 24, studio: 48 };
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-cards]');
const ring = document.querySelector('[data-ring]');
const plans = [...document.querySelectorAll('.plan')];
const finePrice = document.querySelector('[data-fine-price]');
const cycleOpts = [...document.querySelectorAll('.cycle-opt')];

function metrics(card) {
  const w = wrap.getBoundingClientRect();
  const r = card.getBoundingClientRect();
  return { x: r.left - w.left, y: r.top - w.top, w: r.width, h: r.height };
}

function place(card, animate) {
  const m = metrics(card);
  const bw = Math.max(1, ring.offsetWidth);
  const bh = Math.max(1, ring.offsetHeight);
  if (animate) {
    gsap.to(ring, { x: m.x, y: m.y, scaleX: m.w / bw, scaleY: m.h / bh, duration: RING_DURATION, ease: RING_EASE, overwrite: true });
  } else {
    gsap.set(ring, { x: m.x, y: m.y, scaleX: m.w / bw, scaleY: m.h / bh });
  }
}

function select(card, animate) {
  plans.forEach((p) => {
    const on = p === card;
    p.classList.toggle('is-on', on);
    p.setAttribute('aria-checked', on ? 'true' : 'false');
    gsap.to(p.querySelector('.badge'), {
      scale: on ? 1 : 0,
      duration: 0.55,
      ease: on ? 'back.out(2.2)' : 'power2.in',
      delay: on ? 0.5 : 0,
      overwrite: true,
    });
    gsap.to(p, { y: on ? LIFT : 0, duration: 0.6, ease: 'power3.out', overwrite: true });
  });
  place(card, animate);
  finePrice.textContent = `$${PLANS[card.dataset.plan]}`;
  gsap.fromTo(
    finePrice,
    { yPercent: -70, autoAlpha: 0 },
    { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', delay: 0.35, overwrite: 'auto' }
  );
}

function rebase() {
  const selected = document.querySelector('.plan.is-on') || plans[0];
  const m = metrics(selected);
  ring.style.width = `${m.w}px`;
  ring.style.height = `${m.h}px`;
  gsap.set(ring, { scaleX: 1, scaleY: 1 });
  place(selected, false);
}

plans.forEach((p) => {
  p.addEventListener('click', () => select(p, true));
  p.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(p, true);
    }
  });
});

cycleOpts.forEach((opt) => {
  opt.addEventListener('click', () => cycleOpts.forEach((o) => o.classList.toggle('on', o === opt)));
});

window.addEventListener('resize', rebase);
rebase();
plans.forEach((p) => {
  if (p.classList.contains('is-on')) gsap.set(p.querySelector('.badge'), { scale: 1 });
});
