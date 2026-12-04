/**
 * Vertical rail glide. The active marker is one absolutely positioned pill that glides and
 * resizes between rail items with a power3 in-out; the reader crossfades at the same time —
 * the old page lifts away while the new page's kicker, headline, dek, detail rows and chip
 * rise in a stagger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INDICATOR_GLIDE = 1.3; // seconds the pill takes to glide between items
const INDICATOR_EASE = 'power3.inOut';
const CONTENT_RISE = 1.1; // seconds the incoming page takes to settle
const ITEM_STAGGER = 0.12; // seconds between the page's pieces rising
const OLD_LIFT = -14; // px the outgoing page drifts up as it fades
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-rail-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const indicator = document.querySelector('[data-indicator]');

let active = 0;
let tl = null;

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[0], { autoAlpha: 1 });

function placeIndicator(instant) {
  const tab = tabs[active];
  gsap.to(indicator, {
    y: tab.offsetTop,
    height: tab.offsetHeight,
    duration: instant ? 0 : INDICATOR_GLIDE,
    ease: INDICATOR_EASE,
  });
}

function goTo(next) {
  if (next === active) return;
  if (tl) tl.kill();
  const outgoing = panels[active];
  const incoming = panels[next];
  const rise = incoming.querySelectorAll('[data-rise]');
  active = next;
  tabs.forEach((tab, index) => {
    tab.classList.toggle('active', index === next);
    tab.setAttribute('aria-selected', String(index === next));
  });
  tl = gsap.timeline();
  tl.to(indicator, { y: tabs[next].offsetTop, height: tabs[next].offsetHeight, duration: INDICATOR_GLIDE, ease: INDICATOR_EASE }, 0)
    .to(outgoing, { y: OLD_LIFT, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0)
    .fromTo(incoming, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: CONTENT_RISE, ease: 'power3.out' }, 0.35)
    .fromTo(rise, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.85, ease: 'power3.out', stagger: ITEM_STAGGER }, 0.5);
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => goTo(index)));
placeIndicator(true);
window.addEventListener('resize', () => placeIndicator(true));
