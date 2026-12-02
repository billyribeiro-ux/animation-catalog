/**
 * Hover-intent dropdown. A trigger does not open on a pass: the pointer has to rest on it for a
 * moment first. Leaving cancels the wait, and an open panel lingers briefly after the pointer
 * leaves so it can travel down into the panel without it snapping shut.
 *
 * The dwell is made visible with a thin bar that fills under the trigger while the pointer
 * rests, reaching full width exactly when the panel opens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INTENT = 220; // milliseconds the pointer must rest on a trigger before its panel opens
const CLOSE_DELAY = 260; // milliseconds a panel stays open after the pointer leaves
const OPEN = 0.4; // seconds for a panel to drop in
const CLOSE = 0.22; // seconds for a panel to leave
const STAGGER = 0.035; // seconds between one group of the panel arriving and the next
// ---------------------------------------------------------------------------------------------

const triggers = gsap.utils.toArray('[data-trigger]');
const panels = triggers.map((trigger) => document.getElementById(trigger.getAttribute('aria-controls')));
const groups = (index) => panels[index].querySelectorAll('[data-item]');
let openIndex = -1;
let intentTimer = 0;
let closeTimer = 0;

function open(index) {
  clearTimeout(closeTimer);
  if (index === openIndex) return;
  close(openIndex);
  openIndex = index;
  triggers[index].setAttribute('aria-expanded', 'true');
  gsap.killTweensOf([panels[index], groups(index)]);
  gsap.fromTo(panels[index], { y: -12 }, { y: 0, autoAlpha: 1, duration: OPEN, ease: 'power3.out' });
  gsap.fromTo(groups(index), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: OPEN, stagger: STAGGER, ease: 'power3.out' });
}

function close(index) {
  if (index < 0) return;
  triggers[index].setAttribute('aria-expanded', 'false');
  gsap.killTweensOf([panels[index], groups(index)]);
  gsap.to(panels[index], { y: -8, autoAlpha: 0, duration: CLOSE, ease: 'power2.in' });
  if (index === openIndex) openIndex = -1;
}

function scheduleClose() {
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => close(openIndex), CLOSE_DELAY);
}

triggers.forEach((trigger, index) => {
  const bar = trigger.querySelector('[data-bar]');
  trigger.addEventListener('mouseenter', () => {
    clearTimeout(intentTimer);
    clearTimeout(closeTimer);
    if (index === openIndex) return;
    gsap.killTweensOf(bar);
    gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: INTENT / 1000, ease: 'none' });
    intentTimer = setTimeout(() => open(index), INTENT);
  });
  trigger.addEventListener('mouseleave', () => {
    clearTimeout(intentTimer);
    gsap.to(bar, { scaleX: 0, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
    scheduleClose();
  });
  // Touch and keyboard users get the same menu without the dwell.
  trigger.addEventListener('click', () => (index === openIndex ? close(index) : open(index)));
});

// The panel is part of the same hover area: entering it cancels any pending close.
panels.forEach((panel) => {
  panel.addEventListener('mouseenter', () => clearTimeout(closeTimer));
  panel.addEventListener('mouseleave', scheduleClose);
});
