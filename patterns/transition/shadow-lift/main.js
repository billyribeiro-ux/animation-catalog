/**
 * Shadow lift transition.
 *
 * Clicking lifts a project card cleanly off its shelf — rising upward with a deep elevated
 * drop shadow while the shelf dims underneath — then smoothly expands its bounding rectangle
 * to fill the viewport and resolve into the full case-study page. Clicking back reverses the
 * lift and drops the card back into its resting footprint.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 0.42; // seconds the card elevates off the shelf with a deepening cast shadow
const GROW = 0.96; // seconds the floating card expands into the full viewport
const SETTLE = 0.24; // seconds the detail page crossfades in once expanded
const LIFT_Y = -24; // px vertical rise during the initial lift phase
const LIFT_SCALE = 1.06; // subtle scale boost as the card rises toward the viewer
const EASE = 'power2.inOut'; // expansion curve
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const card = document.querySelector('[data-card]');
const shelfBody = document.querySelector('[data-shelf-body]');
const insideBody = document.querySelector('[data-inside-body]');
const sheet = document.querySelector('[data-sheet]');
const tint = document.querySelector('[data-tint]');
const caption = document.querySelector('[data-caption]');

const REST_SHADOW = '0 4px 12px rgba(24, 20, 14, 0.16), 0 14px 32px rgba(24, 20, 14, 0.22)';
const LIFT_SHADOW = '0 28px 56px rgba(20, 16, 10, 0.34), 0 60px 115px rgba(20, 16, 10, 0.42)';

let current = 0;
let busy = false;

function openCase() {
  if (busy || current !== 0) return;
  busy = true;

  const rect = card.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const fromView = views[0];
  const toView = views[1];

  gsap.set(card, { opacity: 0 });
  gsap.set(sheet, {
    visibility: 'visible',
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    borderRadius: 18,
    y: 0,
    scale: 1,
    boxShadow: REST_SHADOW,
  });
  gsap.set(tint, { opacity: 0 });
  gsap.set(caption, { opacity: 1 });
  gsap.set(toView, { visibility: 'visible', opacity: 0 });
  gsap.set(insideBody, { y: 16, opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      fromView.classList.remove('is-active');
      toView.classList.add('is-active');
      gsap.set(sheet, { visibility: 'hidden' });
      gsap.set(shelfBody, { clearProps: 'transform,opacity' });
      gsap.set(card, { clearProps: 'opacity' });
      gsap.set(toView, { clearProps: 'visibility,opacity' });
      gsap.set(insideBody, { clearProps: 'transform,opacity' });
      current = 1;
      busy = false;
    },
  });

  // 1. Lift the card off the shelf with a lush elevated cast shadow while softening the shelf.
  tl.to(
    sheet,
    { y: LIFT_Y, scale: LIFT_SCALE, boxShadow: LIFT_SHADOW, duration: LIFT, ease: 'power2.out' },
    0
  );
  tl.to(shelfBody, { opacity: 0.48, scale: 0.96, duration: LIFT + 0.16, ease: 'power2.out' }, 0);

  // 2. Grow the floating elevated card smoothly into the full viewport, keeping its artwork crisp.
  tl.to(
    sheet,
    {
      left: 0,
      top: 0,
      width: vw,
      height: vh,
      y: 0,
      scale: 1,
      borderRadius: 0,
      duration: GROW,
      ease: EASE,
    },
    LIFT
  );

  // 3. Crossfade cleanly into the full case-study page only right as expansion completes.
  const revealAt = LIFT + GROW - 0.14;
  tl.to(caption, { opacity: 0, duration: 0.22, ease: 'power1.out' }, revealAt - 0.1);
  tl.to(tint, { opacity: 1, duration: SETTLE, ease: 'power2.inOut' }, revealAt - 0.04);
  tl.to(toView, { opacity: 1, duration: SETTLE, ease: 'power2.out' }, revealAt);
  tl.to(insideBody, { y: 0, opacity: 1, duration: SETTLE, ease: 'power3.out' }, revealAt);
}

function closeCase() {
  if (busy || current !== 1) return;
  busy = true;

  const fromView = views[1];
  const toView = views[0];
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  toView.classList.add('is-active');
  gsap.set(shelfBody, { opacity: 0.48, scale: 0.96 });
  gsap.set(card, { opacity: 0 });
  const rect = card.getBoundingClientRect();

  gsap.set(sheet, {
    visibility: 'visible',
    left: 0,
    top: 0,
    width: vw,
    height: vh,
    borderRadius: 0,
    y: 0,
    scale: 1,
    boxShadow: LIFT_SHADOW,
  });
  gsap.set(tint, { opacity: 1 });
  gsap.set(caption, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      fromView.classList.remove('is-active');
      gsap.set(fromView, { clearProps: 'opacity' });
      gsap.set(sheet, { visibility: 'hidden' });
      gsap.set(card, { clearProps: 'opacity' });
      gsap.set(shelfBody, { clearProps: 'transform,opacity' });
      current = 0;
      busy = false;
    },
  });

  tl.to(fromView, { opacity: 0, duration: 0.22, ease: 'power2.in' }, 0);
  tl.to(tint, { opacity: 0, duration: 0.3, ease: 'power2.out' }, 0.06);
  tl.to(
    sheet,
    {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      y: LIFT_Y,
      scale: LIFT_SCALE,
      borderRadius: 18,
      duration: GROW * 0.85,
      ease: EASE,
    },
    0.14
  );
  tl.to(caption, { opacity: 1, duration: 0.22, ease: 'power1.out' }, 0.14 + GROW * 0.55);
  tl.to(shelfBody, { opacity: 1, scale: 1, duration: GROW * 0.65, ease: 'power2.out' }, 0.34);

  const landAt = 0.14 + GROW * 0.85;
  tl.to(
    sheet,
    { y: 0, scale: 1, boxShadow: REST_SHADOW, duration: LIFT * 0.85, ease: 'power2.inOut' },
    landAt
  );
}

document.querySelector('[data-trigger]').addEventListener('click', openCase);
document.querySelector('[data-trigger-back]').addEventListener('click', closeCase);
card.addEventListener('click', openCase);
