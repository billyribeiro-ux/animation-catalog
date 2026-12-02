/**
 * Comic panel transition: an asymmetric grid of inked, halftone-textured panels slides in
 * from separate viewport edges to form a full comic spread, swaps the underlying view at
 * full cover, and exits along opposing vectors to reveal the next issue.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_IN_DURATION = 0.72; // seconds each panel takes to slam into the grid
const PANEL_OUT_DURATION = 0.68; // seconds each panel takes to clear the viewport
const PANEL_STAGGER = 0.085; // seconds between successive panels entering or leaving
const HOLD_DURATION = 0.16; // brief beat at full comic-spread coverage before swapping
const EASE_IN = 'power3.out'; // crisp landing curve for panels locking into the gutters
const EASE_OUT = 'power3.in'; // snappy departure curve as panels pull away
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];

let activeIndex = 0;
let busy = false;

function parkPanels() {
  panels.forEach((panel) => {
    gsap.set(panel, {
      xPercent: Number(panel.dataset.fromX),
      yPercent: Number(panel.dataset.fromY),
      autoAlpha: 0,
    });
  });
}

parkPanels();

function swapView(nextIndex) {
  views.forEach((view, index) => {
    const active = index === nextIndex;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  activeIndex = nextIndex;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === activeIndex) return;
  busy = true;

  const incoming = views[nextIndex];
  const outgoing = views[activeIndex];

  parkPanels();

  const tl = gsap.timeline({
    onComplete() {
      parkPanels();
      busy = false;
    },
  });

  // Subtle recoil on the outgoing view as the comic panels rush in.
  tl.to(outgoing, { scale: 0.96, duration: PANEL_IN_DURATION, ease: 'power2.in' }, 0);

  // Panels slide in from distinct margins and lock into the comic grid.
  panels.forEach((panel, index) => {
    const start = index * PANEL_STAGGER;
    tl.fromTo(
      panel,
      {
        xPercent: Number(panel.dataset.fromX),
        yPercent: Number(panel.dataset.fromY),
        autoAlpha: 1,
      },
      {
        xPercent: 0,
        yPercent: 0,
        duration: PANEL_IN_DURATION,
        ease: EASE_IN,
      },
      start
    );
  });

  const coveredAt = (panels.length - 1) * PANEL_STAGGER + PANEL_IN_DURATION;

  // Swap the active page while the comic grid fills the frame.
  tl.call(() => {
    gsap.set(outgoing, { clearProps: 'transform' });
    swapView(nextIndex);
    gsap.set(incoming, { scale: 1.04 });
  }, null, coveredAt + HOLD_DURATION * 0.5);

  const exitStart = coveredAt + HOLD_DURATION;

  // Panels pull away in opposing directions while the incoming page settles.
  panels.forEach((panel, index) => {
    tl.to(
      panel,
      {
        xPercent: Number(panel.dataset.toX),
        yPercent: Number(panel.dataset.toY),
        duration: PANEL_OUT_DURATION,
        ease: EASE_OUT,
      },
      exitStart + index * PANEL_STAGGER
    );
  });

  tl.to(
    incoming,
    {
      scale: 1,
      duration: PANEL_OUT_DURATION + PANEL_STAGGER * 2,
      ease: 'power2.out',
      clearProps: 'transform',
    },
    exitStart + 0.08
  );
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    transitionTo((activeIndex + 1) % views.length);
  });
});
