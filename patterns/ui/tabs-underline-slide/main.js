/**
 * Tabs with a sliding underline. The line travels in two moves: its leading edge reaches the
 * new tab first, so it stretches across the gap, then its trailing edge catches up and settles
 * with a small overshoot. The panels crossfade underneath, the outgoing one fading out as the
 * incoming one fades up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHASE_1 = 0.32; // seconds for the leading edge to reach the new tab (the line stretches)
const PHASE_2 = 0.42; // seconds for the trailing edge to catch up
const STRETCH_EASE = 'power2.in';
const SETTLE_EASE = 'back.out(1.4)'; // overshoots slightly narrower, then settles
const FADE_OUT = 0.18; // seconds for the outgoing panel to fade
const FADE_IN = 0.5; // seconds for the incoming panel to fade up
const PANEL_RISE = 8; // px the incoming panel rises while it fades in
const BASE = 100; // px natural width of the indicator; scaleX is measured against it
// ---------------------------------------------------------------------------------------------

const tablist = document.querySelector('[role="tablist"]');
const tabs = gsap.utils.toArray('[role="tab"]');
const indicator = document.querySelector('[data-indicator]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
const box = (tab) => ({ left: tab.offsetLeft, width: tab.offsetWidth });

let selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0];
let run = null;

/** Puts the indicator under a tab without animating. */
function fit(tab) {
  run?.kill();
  const { left, width } = box(tab);
  gsap.set(indicator, { x: left, scaleX: width / BASE });
}

function moveTo(tab) {
  if (tab === selected) return;
  const outgoing = panelOf(selected);
  const incoming = panelOf(tab);
  const from = box(selected);
  const to = box(tab);
  selected = tab;
  tabs.forEach((item) => {
    const on = item === tab;
    item.setAttribute('aria-selected', String(on));
    item.tabIndex = on ? 0 : -1;
  });

  if (reduced) {
    fit(tab);
    gsap.set(outgoing, { autoAlpha: 0 });
    gsap.set(incoming, { autoAlpha: 1, y: 0 });
    return;
  }

  // The span from the edge being left to the far edge of the new tab.
  const left = Math.min(from.left, to.left);
  const right = Math.max(from.left + from.width, to.left + to.width);
  gsap.timeline()
    .to(indicator, { x: to.left > from.left ? from.left : to.left, scaleX: (right - left) / BASE, duration: PHASE_1, ease: STRETCH_EASE })
    .to(indicator, { x: to.left, scaleX: to.width / BASE, duration: PHASE_2, ease: SETTLE_EASE });

  run = gsap
    .timeline()
    .to(outgoing, { autoAlpha: 0, duration: FADE_OUT, ease: 'power1.in' }, 0)
    .fromTo(incoming, { autoAlpha: 0, y: PANEL_RISE }, { autoAlpha: 1, y: 0, duration: FADE_IN, ease: 'power2.out' }, FADE_OUT * 0.6);
}

tabs.forEach((tab) => tab.addEventListener('click', () => moveTo(tab)));

// Arrow keys move the selection, as the tabs pattern expects.
tablist.addEventListener('keydown', (event) => {
  const index = tabs.indexOf(selected);
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const next = tabs[(index + step + tabs.length) % tabs.length];
  moveTo(next);
  next.focus();
});

fit(selected);
// Tab widths depend on the fonts, so fit again once they are in, and whenever the layout changes.
document.fonts.ready.then(() => fit(selected));
window.addEventListener('resize', () => fit(selected));
