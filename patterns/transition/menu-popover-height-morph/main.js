/**
 * Stripe-style nav popover that morphs.
 *
 * The popover is one shell that holds three measured content panels. Opening grows the shell
 * out of the trigger itself — width, height and position all tween together — and the active
 * panel's items stagger in as it lands. Clicking another trigger crossfades the content while
 * the shell resizes to the new panel's measurements, and clicking the active trigger shrinks
 * the shell back into it. Panel sizes are measured, never hard-coded in script.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 1.8; // seconds the shell takes to grow out of the trigger
const MORPH_EASE = 'power3.inOut';
const SWITCH_DURATION = 0.55; // seconds to morph between two triggers
const CLOSE_DURATION = 0.45; // seconds to shrink back into the trigger
const ITEM_STAGGER = 0.07; // seconds between items on first open
// ---------------------------------------------------------------------------------------------

const header = document.querySelector('[data-nav]');
const pop = document.querySelector('[data-pop]');
const triggers = gsap.utils.toArray('[data-trigger]');
const panels = {
  product: document.querySelector('[data-panel="product"]'),
  solutions: document.querySelector('[data-panel="solutions"]'),
  resources: document.querySelector('[data-panel="resources"]'),
};
let active = null;
let tl = null;

function itemsOf(panel) {
  return panel.querySelectorAll('[data-item]');
}

function placeFor(trigger, width) {
  const headerRect = header.getBoundingClientRect();
  const rect = trigger.getBoundingClientRect();
  return Math.max(12, Math.min(rect.left - headerRect.left - 18, headerRect.width - width - 12));
}

function syncTriggers() {
  triggers.forEach((t) => t.classList.toggle('active', t.dataset.trigger === active));
}

function open(key, trigger) {
  if (active === key) {
    close();
    return;
  }
  const wasActive = active;
  active = key;
  syncTriggers();
  const panel = panels[key];
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const left = placeFor(trigger, width);
  if (tl) tl.kill();

  if (!wasActive) {
    const headerRect = header.getBoundingClientRect();
    const rect = trigger.getBoundingClientRect();
    gsap.set(pop, {
      left: rect.left - headerRect.left,
      width: trigger.offsetWidth,
      height: 40,
      autoAlpha: 1,
    });
    gsap.set(panel, { autoAlpha: 1, y: 0 });
    tl = gsap.timeline();
    tl.to(pop, { left, width, height, duration: OPEN_DURATION, ease: MORPH_EASE }, 0)
      .fromTo(
        itemsOf(panel),
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: ITEM_STAGGER },
        OPEN_DURATION * 0.32
      );
  } else {
    const prev = panels[wasActive];
    tl = gsap.timeline();
    tl.to(prev, { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in' }, 0)
      .to(pop, { left, width, height, duration: SWITCH_DURATION, ease: MORPH_EASE }, 0)
      .fromTo(panel, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.26)
      .fromTo(
        itemsOf(panel),
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out', stagger: ITEM_STAGGER * 0.6 },
        0.32
      );
  }
}

function close() {
  if (!active) return;
  active = null;
  syncTriggers();
  if (tl) tl.kill();
  tl = gsap.timeline({
    onComplete() {
      gsap.set(pop, { autoAlpha: 0, width: 0, height: 0 });
      Object.values(panels).forEach((p) => gsap.set(p, { autoAlpha: 0, y: 0 }));
    },
  });
  tl.to(pop.querySelectorAll('[data-item]'), { autoAlpha: 0, duration: 0.16 }, 0);
  tl.to(pop, { width: 90, height: 40, autoAlpha: 0, duration: CLOSE_DURATION, ease: 'power3.in' }, 0);
}

triggers.forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    open(trigger.dataset.trigger, trigger);
  });
});

document.addEventListener('click', (event) => {
  if (!pop.contains(event.target)) close();
});

window.addEventListener('resize', close);
