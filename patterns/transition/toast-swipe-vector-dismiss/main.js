/**
 * Swipe-vector toast gestures. The featured toast tracks the pointer as a live vector:
 * an upward swipe (travel or flick velocity) dismisses it out of the stack with tilt and a
 * dimming backdrop; a downward swipe springs it open into its detail card. Anything short
 * of the thresholds springs back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 76; // px between stacked toasts
const DISMISS_PX = 150; // upward travel that completes a dismissal
const FLICK_V = -0.55; // px/ms of upward velocity that also dismisses
const OPEN_PX = 64; // downward travel where the detail card takes over
const FOLLOW = 0.92; // how literally the toast follows the pointer
const TILT = 0.06; // tilt degrees per px of sideways drift
const MAX_TILT = 8; // tilt clamp
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const dimmer = document.querySelector('[data-dimmer]');
const undoBtn = document.querySelector('[data-undo]');
const cards = [...stack.querySelectorAll('.toast')];
let hero = stack.querySelector('.is-hero');
let open = false;
let drag = null;
let dismissedCard = null;
let openFrom = 0;

const slotY = (el) => -(cards.length - 1 - cards.indexOf(el)) * STEP;
const seat = () => cards.forEach((el) => gsap.set(el, { y: slotY(el) }));
seat();

hero.addEventListener('pointerdown', (e) => {
  if (open) return;
  hero.setPointerCapture(e.pointerId);
  gsap.killTweensOf([hero, dimmer, ...cards]);
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), v: 0 };
});

hero.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const now = performance.now();
  drag.v = drag.v * 0.6 + ((e.clientY - drag.y) / Math.max(1, now - drag.t)) * 0.4;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.t = now;
  pose();
});

hero.addEventListener('pointerup', endDrag);
hero.addEventListener('pointercancel', endDrag);

function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dy = drag.y - drag.y0;
  const v = drag.v;
  drag = null;
  if (dy < -DISMISS_PX || v < FLICK_V) dismiss(v);
  else if (dy > OPEN_PX) springOpen();
  else springBack();
}

function pose() {
  const dy = drag.y - drag.y0;
  const dx = drag.x - drag.x0;
  if (dy < 0) {
    const p = Math.min(1, -dy / DISMISS_PX);
    gsap.set(hero, {
      y: slotY(hero) + dy * FOLLOW,
      rotation: gsap.utils.clamp(-MAX_TILT, MAX_TILT, dx * TILT),
      scale: 1 - p * 0.05,
    });
    gsap.set(dimmer, { opacity: p * 0.42 });
    cards.forEach((el) => {
      if (el !== hero) gsap.set(el, { y: slotY(el) - p * 12 });
    });
  } else {
    const p = Math.min(1, dy / (OPEN_PX * 2.2));
    gsap.set(hero, { y: slotY(hero) + dy * 0.22, scale: 1 + p * 0.035, rotation: 0 });
    gsap.set(dimmer, { opacity: p * 0.18 });
  }
}

function springBack() {
  gsap.to(hero, { y: slotY(hero), rotation: 0, scale: 1, duration: 0.9, ease: 'elastic.out(1, 0.55)' });
  gsap.to(dimmer, { opacity: 0, duration: 0.45 });
  cards.forEach((el) => {
    if (el !== hero) gsap.to(el, { y: slotY(el), duration: 0.7, ease: 'elastic.out(1, 0.6)' });
  });
}

function dismiss(v) {
  dismissedCard = hero;
  hero = null;
  cards.splice(cards.indexOf(dismissedCard), 1);
  seat();
  const drift = gsap.utils.clamp(-1, 1, v * 1.6);
  const fly = window.innerHeight - dismissedCard.getBoundingClientRect().top + 120;
  gsap.to(dismissedCard, {
    y: -fly,
    x: drift * 90,
    rotation: drift * 9,
    autoAlpha: 0,
    scale: 0.96,
    duration: 0.55,
    ease: 'power2.in',
    onComplete: () => dismissedCard.remove(),
  });
  gsap.to(dimmer, { opacity: 0, duration: 0.4 });
  cards.forEach((el, i) => {
    gsap.fromTo(el, { y: slotY(el) + 12 }, { y: slotY(el), duration: 0.55, ease: 'back.out(1.7)', delay: 0.16 + i * 0.05 });
  });
  undoBtn.hidden = false;
  gsap.fromTo(undoBtn, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(2)', delay: 0.4 });
}

undoBtn.addEventListener('click', () => {
  undoBtn.hidden = true;
  hero = dismissedCard;
  dismissedCard = null;
  gsap.killTweensOf(hero);
  cards.unshift(hero);
  seat();
  gsap.fromTo(
    hero,
    { y: slotY(hero) - 240, autoAlpha: 0, scale: 0.96, rotation: 0 },
    { y: slotY(hero), autoAlpha: 1, scale: 1, duration: 0.9, ease: 'back.out(1.4)' }
  );
});

function springOpen() {
  open = true;
  const detail = hero.querySelector('[data-detail]');
  const rows = [...detail.children];
  openFrom = hero.getBoundingClientRect().height;
  detail.style.display = 'block';
  gsap.set(detail, { autoAlpha: 0 });
  gsap
    .timeline()
    .to(hero, { height: openFrom + detail.offsetHeight + 10, duration: 0.66, ease: 'back.out(1.3)' }, 0)
    .to(dimmer, { opacity: 0.3, duration: 0.5 }, 0)
    .fromTo(rows, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.07, ease: 'power2.out' }, 0.18);
  cards.forEach((el) => {
    if (el !== hero) gsap.to(el, { autoAlpha: 0.4, duration: 0.45 });
  });
  detail.querySelector('[data-close]').addEventListener('click', collapse, { once: true });
}

function collapse() {
  const detail = hero.querySelector('[data-detail]');
  gsap
    .timeline({
      onComplete: () => {
        detail.style.display = 'none';
        hero.style.height = '';
        open = false;
      },
    })
    .to([...detail.children], { autoAlpha: 0, duration: 0.22 }, 0)
    .to(hero, { height: openFrom, duration: 0.5, ease: 'power3.inOut' }, 0)
    .to(dimmer, { opacity: 0, duration: 0.4 }, 0)
    .to(
      cards.filter((el) => el !== hero),
      { autoAlpha: 1, duration: 0.4 },
      0.15
    );
}
